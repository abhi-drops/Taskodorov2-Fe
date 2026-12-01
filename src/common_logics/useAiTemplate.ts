import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../lib/auth/useAuth'
import { setAiQuota } from './useAiQuota'
import { aiErrorMessage } from '../lib/api/dashboards'
import type { AiQuota } from '../lib/api/dashboards'
import { ApiError } from '../types/api'
import { templateApi } from '../lib/api/templates'
import { parseTemplateFile, serializeTemplate } from '../lib/templates/templateFile'
import type { TemplateContent } from '../types/template'

export const AI_TEMPLATE_EXAMPLE_PROMPTS = [
  'A board for planning a wedding',
  'Weekly meal planner',
  'Study plan for exams',
  'Habit tracker with counters',
]

/** How long after a result Regenerate stays disabled, so the model can't be spammed. */
const REGENERATE_COOLDOWN_MS = 1500

const INVALID_MESSAGE = "The AI couldn't build a valid template. Try rephrasing your request."

type Phase = 'form' | 'loading' | 'preview'

export interface AiTemplateResult {
  name: string
  content: TemplateContent
}

/**
 * The AI template flow: prompt → loading (cancellable) → preview of the returned template.
 * Nothing is saved here: the caller decides what accepting does.
 */
export function useAiTemplate({ currentContent }: { currentContent?: TemplateContent }) {
  const { token } = useAuth()
  const [prompt, setPrompt] = useState('')
  const [phase, setPhase] = useState<Phase>('form')
  const [preview, setPreview] = useState<AiTemplateResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [coolingDown, setCoolingDown] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => () => abortRef.current?.abort(), [])

  useEffect(() => {
    if (phase !== 'loading') return
    const started = Date.now()
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [phase])

  async function generate() {
    if (!token || prompt.trim() === '' || phase === 'loading' || coolingDown) return
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setError(null)
    setElapsed(0)
    setPhase('loading')
    try {
      const response = await templateApi.generate(
        { prompt: prompt.trim(), ...(currentContent ? { currentContent } : {}) },
        token,
        controller.signal,
      )
      setAiQuota(response.quota)
      // The server already sanitised it, but it is LLM output: run it through the same
      // parser as an imported file before it is shown or saved.
      const checked =
        typeof response.name === 'string' && response.content
          ? parseTemplateFile(serializeTemplate(response.name, response.content))
          : null
      if (!checked || checked.content.groups.length === 0) {
        setError(INVALID_MESSAGE)
        setPhase(preview ? 'preview' : 'form')
        return
      }
      setPreview(checked)
      setPhase('preview')
      setCoolingDown(true)
      setTimeout(() => setCoolingDown(false), REGENERATE_COOLDOWN_MS)
    } catch (err) {
      if (controller.signal.aborted) return
      if (err instanceof ApiError && err.status === 429)
        setAiQuota((err.body as { quota?: AiQuota } | undefined)?.quota)
      setError(aiErrorMessage(err, 'template'))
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
    phase,
    backToForm: () => setPhase('form'),
    preview,
    error,
    elapsed,
    coolingDown,
    generate,
    cancel,
  }
}
