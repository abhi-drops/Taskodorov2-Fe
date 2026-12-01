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

export const dashboardApi = {
  /** `POST /ai/dashboard` (auth required). The response is validated server-side, and
   *  again by the caller. */
  generate(payload: AiDashboardRequest, token: string, signal?: AbortSignal) {
    return api.post<{ config: unknown }>('/ai/dashboard', payload, token, signal)
  },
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
      case 429:
        return 'Too many AI requests for now. Wait a minute and try again.'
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
