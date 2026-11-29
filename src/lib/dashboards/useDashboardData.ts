import { useEffect, useState } from 'react'
import { listNotesByWorkspace } from '../db/notes'
import { listGroups } from '../db/groups'
import { listEventsBefore } from '../db/events'
import { onLocalChange } from '../db/localChange'
import { useSync } from '../sync/useSync'
import { buildFieldContext, type DashboardData, type FieldContext } from './fields'
import type { DashboardConfig } from '../../types/dashboard'

const RELOAD_DEBOUNCE_MS = 300

/** Whether any widget reads the activity log (the only expensive source to load). */
export function usesActivity(config: DashboardConfig | null): boolean {
  return !!config?.widgets?.some((w) => w.query?.source === 'activity')
}

/**
 * The data a workspace's dashboards query: its notes and groups, plus the activity log
 * only when a widget uses it. Reloads (debounced) on local edits and sync pulls, so a
 * note checked on the board or arriving from another device updates an open dashboard.
 */
export function useDashboardData(workspaceId: string | null, needActivity: boolean) {
  const { appliedAt } = useSync()
  const [loaded, setLoaded] = useState<{ data: DashboardData; fields: FieldContext } | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const off = onLocalChange(() => {
      clearTimeout(timer)
      timer = setTimeout(() => setVersion((v) => v + 1), RELOAD_DEBOUNCE_MS)
    })
    return () => {
      off()
      clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    if (!workspaceId) return
    let cancelled = false
    Promise.all([
      listNotesByWorkspace(workspaceId),
      listGroups(workspaceId),
      needActivity ? listEventsBefore(workspaceId, Date.now() + 1) : Promise.resolve([]),
    ]).then(([notes, groups, events]) => {
      if (cancelled) return
      const data = { notes, groups, events }
      setLoaded({ data, fields: buildFieldContext(data) })
    })
    return () => {
      cancelled = true
    }
  }, [workspaceId, needActivity, version, appliedAt])

  return { data: loaded?.data ?? null, fields: loaded?.fields ?? null }
}
