import { useEffect } from 'react'
import { AiStage } from './AiStage'
import { preloadAiPawResults } from './ui/aiPawPreload'
import { AnimatedIcon } from './ui/AnimatedIcon'
import { Button } from './ui/Button'
import { CheckIcon } from './ui/icons'

/** Seconds each step is shown for, spread over the backend's ~95 s deadline. */
const STEP_SECONDS = 15

/** One sticky-note colour per step, in the order the app's notes use them. */
const STEP_COLORS = ['bg-sticky-yellow', 'bg-sticky-coral', 'bg-sticky-green', 'bg-sticky-blue']

/**
 * The wait while the AI works (10-70 s, up to ~95 s): a violet stage with the brewing cat,
 * the current step in words, the steps as a segmented progress bar (sticky-note colours) that fills in as time passes,
 * and Cancel. The steps are a guess from elapsed time, not real progress; past the last
 * one it says it is still working. Shared by the template and dashboard AI dialogs.
 */
export interface AiWorkingStep {
  /** One or two words, for the chip. */
  chip: string
  /** The sentence shown while it is current. */
  message: string
}

export function AiWorking({ steps, elapsed, onCancel }: { steps: AiWorkingStep[]; elapsed: number; onCancel: () => void }) {
  // The waiting is the time to fetch the result animations.
  useEffect(preloadAiPawResults, [])

  const current = Math.min(steps.length - 1, Math.floor(elapsed / STEP_SECONDS))
  const overtime = elapsed >= steps.length * STEP_SECONDS
  const message = overtime ? 'Still working, almost there…' : steps[current].message

  return (
    <div className="flex flex-col items-center gap-4" role="status" aria-live="polite">
      <AiStage state="brewing" label="Paw is on it" className="h-60" catClassName="mb-2 h-48">
        <span className="absolute right-3 top-3 border-2 border-ink bg-white px-2 py-0.5 font-display text-xs font-bold tabular-nums text-ink shadow-card">
          {elapsed}s
        </span>
      </AiStage>

      <div className="flex flex-col items-center gap-0.5 text-center">
        <p className="text-lg font-bold text-fg">{message}</p>
        <p className="text-sm text-muted">Can take a minute or more. Cancel any time.</p>
      </div>

      <ol className="grid w-full gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((step, i) => {
          const done = i < current || overtime
          const active = i === current && !overtime
          return (
            <li key={step.chip} className="flex min-w-0 flex-col gap-1.5">
              <span
                className={`relative h-3 overflow-hidden border-2 border-ink transition-colors ${
                  done ? STEP_COLORS[i % STEP_COLORS.length] : 'bg-field'
                }`}
                aria-hidden
              >
                {active && (
                  <span className="absolute inset-y-0 left-0 w-1/3 animate-[ai-slide_1.4s_ease-in-out_infinite] bg-accent-purple motion-reduce:animate-none" />
                )}
              </span>
              <span
                className={`flex items-center justify-center gap-1 truncate text-xs ${
                  active ? 'font-bold text-fg' : done ? 'font-medium text-body' : 'text-muted'
                }`}
              >
                {done && <AnimatedIcon icon={CheckIcon} size={12} still />}
                <span className="truncate">{step.chip}</span>
              </span>
            </li>
          )
        })}
      </ol>

      <Button type="button" variant="secondary" onClick={onCancel}>
        Cancel
      </Button>
    </div>
  )
}
