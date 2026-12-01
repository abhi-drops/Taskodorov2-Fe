import { api } from './client'
import { ApiError } from '../../types/api'
import type { DashboardConfig } from '../../types/dashboard'

export interface AiDashboardRequest {
  prompt: string
  workspaceName?: string
  schema?: { groups: string[]; fields: { source: string; field: string; kind: string; label: string; options?: string[] }[] }
  /** Counts only, no note text: per-group totals, category breakdowns, date ranges. */
  stats?: object
  /** A few example notes, only when the user opted in. */
  sample?: object[]
  currentConfig?: DashboardConfig
}

/** Usage against the weekly AI limit. `limit: null` means unlimited; never hardcode the limit. */
export interface AiQuota {
  plan: string
  limit: number | null
  /** Generations in the last 7 days. */
  used: number
  /** When the oldest counted use ages out (one slot frees); null if nothing is used. */
  resetsAt: string | null
}

export const dashboardApi = {
  /** `POST /ai/dashboard` (auth required). The response is validated server-side, and
   *  again by the caller. */
  generate(payload: AiDashboardRequest, token: string, signal?: AbortSignal) {
    return api.post<{ config: unknown; quota?: AiQuota }>('/ai/dashboard', payload, token, signal)
  },

  /** `GET /ai/usage` (auth required). Does not consume a use. */
  usage(token: string, signal?: AbortSignal) {
    return api.get<{ quota: AiQuota }>('/ai/usage', token, signal)
  },
}

/** Uses left, or `null` when unlimited. */
export function quotaRemaining(quota: AiQuota | null): number | null {
  if (!quota || quota.limit === null) return null
  return Math.max(0, quota.limit - quota.used)
}

export function quotaExhausted(quota: AiQuota | null): boolean {
  return quota !== null && quota.limit !== null && quota.used >= quota.limit
}

export function resetsPhrase(resetsAt: string | null | undefined): string {
  if (!resetsAt) return ''
  const when = new Date(resetsAt)
  if (Number.isNaN(when.getTime())) return ''
  return ` More available ${when.toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' })}.`
}

/**
 * A friendly message for a failed AI request. The backend's `/ai/dashboard` errors are
 * `{ error }`, not the `{ message }` `ApiError` reads, so `err.message` would only be the
 * generic "Request failed (503)".
 */
export function aiErrorMessage(err: unknown, subject: 'dashboard' | 'template' = 'dashboard'): string {
  if (err instanceof ApiError) {
    switch (err.status) {
      case 401:
        return 'Your session has expired. Sign in again in Settings to use AI.'
      case 400:
      case 413:
        return subject === 'template'
          ? 'That request is too long. Shorten the description.'
          : 'That request is too long. Shorten the description, or turn off sharing sample notes.'
      case 429: {
        const quota = (err.body as { quota?: AiQuota } | undefined)?.quota
        if (quota && quota.limit !== null)
          return `You've used all ${quota.limit} AI generations for this week.${resetsPhrase(quota.resetsAt)}`
        return 'Too many AI requests for now. Wait a minute and try again.'
      }
      case 502:
        return `The AI couldn't build a valid ${subject}. Try rephrasing your request.`
      case 503:
        return 'AI is temporarily unavailable. Try again in a little while.'
    }
    const text = (err.body as { error?: string } | undefined)?.error
    return text ? `AI request failed: ${text}` : 'AI request failed. Try again.'
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) return "You're offline. AI needs an internet connection."
  return "Couldn't reach the server. Check your connection and try again."
}
