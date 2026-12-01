import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { useAuth } from '../lib/auth/useAuth'
import { dashboardApi, quotaExhausted, quotaRemaining, resetsPhrase as quotaResetsPhrase } from '../lib/api/dashboards'
import type { AiQuota } from '../lib/api/dashboards'

// Last known quota, shared by every AI dialog so a generation in one updates the other.
let current: AiQuota | null = null
const listeners = new Set<() => void>()

/** Record the quota a generation (or a 429) just returned. */
export function setAiQuota(quota: AiQuota | null | undefined) {
  if (!quota) return
  current = quota
  listeners.forEach((l) => l())
}

function subscribe(callback: () => void) {
  listeners.add(callback)
  return () => {
    listeners.delete(callback)
  }
}

/**
 * The AI usage counter. Fetches `GET /ai/usage` when mounted (free, consumes no use) and
 * follows `setAiQuota` after that. A failed fetch keeps the last known value: the
 * generate call itself still enforces the limit.
 */
export function useAiQuota() {
  const { token } = useAuth()
  const quota = useSyncExternalStore(subscribe, () => current)

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    dashboardApi
      .usage(token, controller.signal)
      .then((res) => setAiQuota(res.quota))
      .catch(() => {})
    return () => controller.abort()
  }, [token])

  const remaining = quotaRemaining(quota)
  const exhausted = quotaExhausted(quota)
  const refreshFrom = useCallback((q: AiQuota | undefined) => setAiQuota(q), [])
  return { quota, remaining, exhausted, setQuota: refreshFrom }
}

/** "3 of 5 AI generations left this week", or `null` when unlimited or not yet known. */
export function quotaLabel(quota: AiQuota | null): string | null {
  const remaining = quotaRemaining(quota)
  if (!quota || remaining === null || quota.limit === null) return null
  if (remaining === 0) return `You've used all ${quota.limit} AI generations for this week.${quotaResetsPhrase(quota.resetsAt)}`
  return `${remaining} of ${quota.limit} AI generations left this week`
}
