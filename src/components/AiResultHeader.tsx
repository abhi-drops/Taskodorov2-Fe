import type { ReactNode } from 'react'
import { AiGin } from './ui/AiGin'
import { AI_STAGE_FILL } from './ui/aiStyles'

/**
 * The top of an AI result view: a small violet tile with the result animation (success, or
 * fail when Regenerate failed) beside a yellow label, an optional one-line title and whatever the
 * caller puts under it (the Name field). Compact on purpose, so the preview gets the room;
 * the prompt and waiting views, and the narrower template dialog's result, use the big `AiStage`.
 */
export function AiResultHeader({
  state,
  title,
  children,
}: {
  state: 'success' | 'fail'
  /** Shown beside the label; leave out when the label says it all. */
  title?: string
  children?: ReactNode
}) {
  const failed = state === 'fail'
  return (
    <div className="flex items-end gap-3">
      <div
        className="relative flex h-24 w-32 shrink-0 items-end justify-center overflow-hidden border-[3px] border-ink bg-accent-purple shadow-card"
        style={AI_STAGE_FILL}
      >
        <AiGin state={state} className="-mb-4 h-[104px] max-w-none shrink-0" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="border-2 border-ink bg-sticky-yellow px-2 py-0.5 font-display text-xs font-bold uppercase text-ink shadow-card">
            {failed ? 'Oops' : 'Done!'}
          </span>
          {title && <span className="truncate text-sm font-bold text-fg">{title}</span>}
        </div>
        {children}
      </div>
    </div>
  )
}
