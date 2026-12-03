import { AiGin } from './ui/AiGin'
import { AI_STAGE_FILL } from './ui/aiStyles'

/**
 * The "Generate with AI" tile that sits in a grid of choices (New workspace, New dashboard):
 * a violet patterned preview with the thinking cat cropped to its upper body (the head
 * alone on mobile), and a bold label. It is an action, not a choice, so it is never "selected".
 */
export function AiGenerateTile({
  onClick,
  isMobile,
  disabled = false,
  className = '',
}: {
  onClick: () => void
  isMobile: boolean
  disabled?: boolean
  /** Extra classes for the button, e.g. `col-span-2` to fill a row of the grid. */
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex min-w-0 flex-col rounded-card border-[3px] border-ink bg-white text-left shadow-card transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white ${
        isMobile ? 'gap-1.5 p-1.5' : 'gap-3 p-3'
      } ${className}`}
    >
      <span
        className={`flex items-start justify-center overflow-hidden border border-ink bg-accent-purple text-white ${
          isMobile ? 'h-12' : 'h-32'
        }`}
        style={AI_STAGE_FILL}
      >
        <AiGin state={isMobile ? 'head' : 'thinking'} className={isMobile ? 'h-9' : 'mt-0.5 h-[150px] max-w-none shrink-0'} />
      </span>
      <span className={`flex items-center gap-1.5 font-bold text-ink ${isMobile ? 'text-xs' : 'text-base'}`}>
        <span className="line-clamp-2">Generate with AI</span>
      </span>
    </button>
  )
}
