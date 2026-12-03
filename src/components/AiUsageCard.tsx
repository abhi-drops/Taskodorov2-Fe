import { Link } from 'react-router'
import { formatDistanceToNow } from 'date-fns'
import { AiStage } from './AiStage'
import { useAuth } from '../lib/auth/useAuth'
import { useAiQuota } from '../common_logics/useAiQuota'
import { usePlatform } from '../lib/platform/usePlatform'

const MAX_SEGMENTS = 20

function planName(plan: string) {
  return plan === 'unlimited' ? 'Unlimited' : plan.charAt(0).toUpperCase() + plan.slice(1)
}

/**
 * Settings → AI: how many "Generate with AI" uses the account has left this week, as a
 * row of segments (one per use), with when the next slot frees up. The numbers all come
 * from the server's quota object, so a future plan needs no change here.
 */
export function AiUsageCard() {
  const { isMobile } = usePlatform()
  const { status, token } = useAuth()
  const { quota, remaining, exhausted } = useAiQuota()
  const signedIn = status === 'authenticated' && !!token

  let body: React.ReactNode
  if (!signedIn) {
    body = (
      <p className="text-sm text-body">
        Generating dashboards and templates with AI needs an account.{' '}
        <Link to="/settings?tab=account" className="font-bold underline hover:opacity-70">
          Sign in
        </Link>{' '}
        to use it.
      </p>
    )
  } else if (!quota) {
    body = <div aria-hidden className="h-10 animate-pulse bg-hairline" />
  } else if (quota.limit === null) {
    body = (
      <div className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-display text-3xl font-bold text-fg">
            {quota.used}
            <span className="text-lg text-muted"> used this week</span>
          </p>
          <span className="shrink-0 border-2 border-ink bg-sticky-yellow px-2 py-0.5 font-display text-xs font-bold uppercase text-ink shadow-card">
            {planName(quota.plan)}
          </span>
        </div>
        <p className="text-sm text-body">
          No weekly limit on this account. Generate as much as you like.
        </p>
      </div>
    )
  } else {
    const shown = Math.min(quota.limit, MAX_SEGMENTS)
    const filled = quota.limit > MAX_SEGMENTS ? Math.round((quota.used / quota.limit) * shown) : quota.used
    const resets = quota.resetsAt ? new Date(quota.resetsAt) : null
    const resetsText = resets && !Number.isNaN(resets.getTime()) ? formatDistanceToNow(resets, { addSuffix: true }) : null
    body = (
      <div className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-display text-3xl font-bold text-fg">
            {remaining}
            <span className="text-lg text-muted"> of {quota.limit} left</span>
          </p>
          <span className="shrink-0 border-2 border-ink bg-sticky-yellow px-2 py-0.5 font-display text-xs font-bold uppercase text-ink shadow-card">
            {planName(quota.plan)}
          </span>
        </div>
        <div
          role="meter"
          aria-label="AI generations used this week"
          aria-valuemin={0}
          aria-valuemax={quota.limit}
          aria-valuenow={quota.used}
          className="flex gap-1"
        >
          {Array.from({ length: shown }, (_, i) => (
            <span
              key={i}
              className={`h-3 flex-1 border-2 border-ink ${i < filled ? (exhausted ? 'bg-sticky-coral' : 'bg-accent-purple') : 'bg-field'}`}
            />
          ))}
        </div>
        <p className="text-sm text-body">
          {exhausted
            ? `You've used them all. ${resetsText ? `The next one frees up ${resetsText}.` : ''}`
            : quota.used === 0
              ? 'Nothing used yet. Your uses refill on a rolling 7-day window.'
              : `${quota.used} used in the last 7 days.${resetsText ? ` The oldest frees up ${resetsText}.` : ''}`}
        </p>
      </div>
    )
  }

  return (
    <section aria-label="AI usage" className="flex flex-col gap-3 border-2 border-ink bg-panel p-3 shadow-card">
      <AiStage state="usage" label="AI usage" className="h-48" catClassName="-mb-3 h-48" catSide="right">
        {!isMobile && (
          <span className="absolute bottom-4 left-5 font-display text-4xl font-bold text-white [text-shadow:2px_2px_0_var(--color-ink,#1a1a1a)]">
            Leave it to Gin
          </span>
        )}
      </AiStage>
      {body}
    </section>
  )
}
