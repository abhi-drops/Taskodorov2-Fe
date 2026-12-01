import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useAuth } from '../lib/auth/useAuth'
import { setAiQuota } from './useAiQuota'
import { dashboardApi, aiErrorMessage } from '../lib/api/dashboards'
import type { AiQuota } from '../lib/api/dashboards'
import { ApiError } from '../types/api'
import { buildAiRequest, checkAiConfig } from '../lib/dashboards/aiRequest'
import { loadAiShareSample, saveAiShareSample } from '../lib/storage/preferences'
import type { DashboardData } from '../lib/dashboards/fields'
import type { DashboardConfig } from '../types/dashboard'

function subscribeOnline(callback: () => void) {
  window.addEventListener('online', callback)
  window.addEventListener('offline', callback)
  return () => {
    window.removeEventListener('online', callback)
    window.removeEventListener('offline', callback)
  }
}

/**
 * Why "Generate with AI" can't be used right now, or `null` when it can. It needs an
 * account (the backend routes are auth-only) and a connection, like the other account
 * features. Shared by the dashboard and template AI flows; guests can turn on the AI
 * Guide in Settings to use an outside assistant instead.
 */
export function useAiUnavailableReason(): string | null {
  const { status, token } = useAuth()
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine)
  if (status !== 'authenticated' || !token)
    return 'Sign in (Settings → Account) to generate with AI.'
  if (!online) return "You're offline. AI needs an internet connection."
  return null
}

export const AI_EXAMPLE_PROMPTS = [
  'How many notes I check each week',
  'Counters against their targets',
  'Which groups have the most open notes',
  'My activity over the last month',
]

/** How long after a result Regenerate stays disabled, so the free model can't be spammed. */
const REGENERATE_COOLDOWN_MS = 1500

type Phase = 'form' | 'loading' | 'preview'

/**
 * The AI dashboard flow: prompt → loading (cancellable) → preview of the returned config
 * with the user's real data. Nothing is saved here: the caller decides what Save does.
 */
export function useAiDashboard({
  data,
  workspaceName,
  currentConfig,
}: {
  data: DashboardData | null
  workspaceName: string | undefined
  /** "Modify with AI": the dashboard being changed. */
  currentConfig?: DashboardConfig
}) {
  const { token } = useAuth()
  const [prompt, setPrompt] = useState('')
  const [shareSample, setShareSampleState] = useState(false)
  const [phase, setPhase] = useState<Phase>('form')
  const [preview, setPreview] = useState<DashboardConfig | null>(null)
  const [dropped, setDropped] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [coolingDown, setCoolingDown] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    loadAiShareSample().then(setShareSampleState)
    return () => abortRef.current?.abort()
  }, [])

  useEffect(() => {
    if (phase !== 'loading') return
    const started = Date.now()
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [phase])

  function setShareSample(share: boolean) {
    setShareSampleState(share)
    saveAiShareSample(share)
  }

  async function generate() {
    if (!token || !data || prompt.trim() === '' || phase === 'loading' || coolingDown) return
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setError(null)
    setElapsed(0)
    setPhase('loading')
    try {
      const body = buildAiRequest({ prompt, workspaceName, data, shareSample, currentConfig })
      const response = await dashboardApi.generate(body, token, controller.signal)
      setAiQuota(response.quota)
      const checked = checkAiConfig(response.config)
      if (!checked.ok) {
        setError("The AI couldn't build a valid dashboard. Try rephrasing your request.")
        setPhase(preview ? 'preview' : 'form')
        return
      }
      if (checked.config.widgets.length === 0) {
        setError('The AI returned an empty dashboard. Try describing what you want to see.')
        setPhase(preview ? 'preview' : 'form')
        return
      }
      setPreview(checked.config)
      setDropped(checked.dropped)
      setPhase('preview')
      setCoolingDown(true)
      setTimeout(() => setCoolingDown(false), REGENERATE_COOLDOWN_MS)
    } catch (err) {
      if (controller.signal.aborted) return
      if (err instanceof ApiError && err.status === 429)
        setAiQuota((err.body as { quota?: AiQuota } | undefined)?.quota)
      setError(aiErrorMessage(err))
      setPhase(preview ? 'preview' : 'form')
    }
  }

  function cancel() {
    abortRef.current?.abort()
    setPhase(preview ? 'preview' : 'form')
  }

  return {
    prompt,
    setPrompt,
    shareSample,
    setShareSample,
    phase,
    backToForm: () => setPhase('form'),
    preview,
    dropped,
    error,
    elapsed,
    coolingDown,
    generate,
    cancel,
  }
}
