import { useEffect, useMemo, useRef, useState } from 'react'
import { createDashboard, getDashboardById, updateDashboard } from '../lib/db/dashboards'
import { validateDashboardConfig } from '../lib/dashboards/validate'
import { BLANK_CONFIG } from '../lib/dashboards/presets'
import type { Dashboard, DashboardConfig } from '../types/dashboard'

const MAX_HISTORY = 50
/** Typing (JSON tab, a title) within this long of the last keystroke is one undo step. */
const COALESCE_MS = 1000

function pretty(config: unknown) {
  return JSON.stringify(config, null, 2)
}

/**
 * The dashboard editor's draft: the config being edited, its undo/redo stack, the JSON
 * tab's text, and Save. Edits stay in memory; nothing is written to SQLite until Save,
 * because every write marks the row dirty and schedules a sync push.
 *
 * `dashboardId === 'new'` edits an unsaved dashboard (an AI result opened with Edit),
 * whose `initial` comes from the navigation state; Save creates it.
 */
export function useDashboardEditor(
  dashboardId: string,
  workspaceId: string | null,
  initial: { name: string; config: DashboardConfig } | null,
) {
  const isNew = dashboardId === 'new'
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>('loading')
  const [savedId, setSavedId] = useState<string | null>(isNew ? null : dashboardId)
  const [name, setName] = useState('')
  const [draft, setDraft] = useState<DashboardConfig>(BLANK_CONFIG)
  const [past, setPast] = useState<DashboardConfig[]>([])
  const [future, setFuture] = useState<DashboardConfig[]>([])
  const [jsonText, setJsonTextState] = useState('')
  const [saved, setSaved] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const lastTyped = useRef<{ key: string; at: number }>({ key: '', at: 0 })

  useEffect(() => {
    let cancelled = false
    async function load() {
      const dashboard: Pick<Dashboard, 'name' | 'config'> | null = isNew ? initial : await getDashboardById(dashboardId)
      if (cancelled) return
      if (!dashboard) {
        setStatus('missing')
        return
      }
      const result = validateDashboardConfig(dashboard.config)
      // An invalid stored config opens with its raw JSON, to be fixed in the JSON tab.
      setDraft(result.ok ? result.config : BLANK_CONFIG)
      setJsonTextState(pretty(dashboard.config))
      setName(dashboard.name)
      setSaved(isNew ? null : JSON.stringify({ name: dashboard.name, config: dashboard.config }))
      setStatus('ready')
    }
    load()
    return () => {
      cancelled = true
    }
    // `initial` is navigation state: read once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dashboardId, isNew])

  const jsonResult = useMemo(() => {
    try {
      return validateDashboardConfig(JSON.parse(jsonText))
    } catch {
      return { ok: false as const, errors: ['Not valid JSON'] }
    }
  }, [jsonText])

  const validation = useMemo(() => validateDashboardConfig(draft), [draft])

  function commit(next: DashboardConfig, coalesce = false) {
    if (!coalesce) {
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), draft])
      setFuture([])
    }
    setDraft(next)
    setJsonTextState(pretty(next))
  }

  /** Whether this keystroke continues the last one (same `key`, soon after). */
  function continuesTyping(key: string | undefined) {
    if (!key) {
      lastTyped.current = { key: '', at: 0 }
      return false
    }
    const now = Date.now()
    const continues = lastTyped.current.key === key && now - lastTyped.current.at < COALESCE_MS
    lastTyped.current = { key, at: now }
    return continues
  }

  /** `typingKey` (e.g. a widget's title field) folds a run of keystrokes into one undo step. */
  function edit(fn: (config: DashboardConfig) => DashboardConfig, typingKey?: string) {
    commit(fn(draft), continuesTyping(typingKey))
  }

  /** Typing in the JSON tab: applied to the draft whenever it is valid. */
  function setJsonText(text: string) {
    setJsonTextState(text)
    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      return
    }
    const result = validateDashboardConfig(parsed)
    if (!result.ok) return
    if (!continuesTyping('json')) {
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), draft])
      setFuture([])
    }
    setDraft(result.config)
  }

  function undo() {
    const previous = past[past.length - 1]
    if (!previous) return
    setPast(past.slice(0, -1))
    setFuture([draft, ...future])
    setDraft(previous)
    setJsonTextState(pretty(previous))
  }

  function redo() {
    const next = future[0]
    if (!next) return
    setFuture(future.slice(1))
    setPast([...past, draft])
    setDraft(next)
    setJsonTextState(pretty(next))
  }

  const current = JSON.stringify({ name, config: draft })
  const dirty = saved === null || current !== saved
  const canSave = validation.ok && jsonResult.ok && name.trim() !== '' && dirty && !saving

  /** Saves the draft; resolves with the dashboard's id (new for a first save). */
  async function save(): Promise<string | null> {
    if (!canSave) return null
    setSaving(true)
    try {
      const finalName = name.trim().slice(0, 200)
      let id = savedId
      if (id === null) {
        if (!workspaceId) return null
        id = (await createDashboard({ workspaceId, name: finalName, config: draft })).id
        setSavedId(id)
      } else {
        await updateDashboard(id, { name: finalName, config: draft })
      }
      setSaved(JSON.stringify({ name: finalName, config: draft }))
      setName(finalName)
      return id
    } finally {
      setSaving(false)
    }
  }

  return {
    status,
    savedId,
    name,
    setName,
    draft,
    edit,
    /** Replace the whole draft (Import JSON, Modify with AI) as one undo step. */
    replace: (config: DashboardConfig) => commit(config),
    undo,
    redo,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    jsonText,
    setJsonText,
    jsonErrors: jsonResult.ok ? [] : jsonResult.errors,
    validationErrors: validation.ok ? [] : validation.errors,
    dirty,
    canSave,
    saving,
    save,
  }
}
