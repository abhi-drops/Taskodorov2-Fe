import type { ReactNode } from 'react'
import { AiPaw, type AiPawState } from './ui/AiPaw'
import { AI_STAGE_FILL } from './ui/aiStyles'

/**
 * The violet stage AI Paw stands on at the top of every AI dialog state (prompt, waiting,
 * result): the tile's pattern, an ink border and shadow, a yellow label top left, and
 * whatever `children` the state adds (e.g. the elapsed-time chip).
 */
export function AiStage({
  state,
  label,
  className = 'h-56',
  catClassName = 'mb-2 h-44',
  catSide = 'center',
  children,
}: {
  state: AiPawState
  label?: string
  /** The stage's height. */
  className?: string
  /** The cat's height and bottom margin; a negative margin crops it at the stage's edge to zoom in. Keep it clear of the label above. */
  catClassName?: string
  /** Where the cat stands: centred, or pushed to the right for a wide stage that has room beside it. */
  catSide?: 'center' | 'right'
  children?: ReactNode
}) {
  return (
    <div
      className={`relative flex w-full items-end ${catSide === 'right' ? 'justify-end pr-[8%]' : 'justify-center'} overflow-hidden border-[3px] border-ink bg-accent-purple shadow-card ${className}`}
      style={AI_STAGE_FILL}
    >
      {label && (
        <span className="absolute left-3 top-3 border-2 border-ink bg-sticky-yellow px-2 py-0.5 font-display text-xs font-bold uppercase text-ink shadow-card">
          {label}
        </span>
      )}
      {children}
      <AiPaw state={state} className={catClassName} />
    </div>
  )
}
