import type { CSSProperties } from 'react'

/**
 * The fill of every violet AI stage (the New workspace tile, the loading card): a soft
 * light glow behind the cat over faint diagonal stripes, both white at low alpha so they
 * only tint the violet and fade out toward the edges.
 */
export const AI_STAGE_FILL: CSSProperties = {
  backgroundImage: [
    'radial-gradient(circle at 50% 55%, rgb(255 255 255 / 0.3), transparent 62%)',
    'repeating-linear-gradient(135deg, rgb(255 255 255 / 0.1) 0 2px, transparent 2px 12px)',
  ].join(', '),
}

const EXAMPLE_COLORS = ['bg-sticky-yellow', 'bg-sticky-coral', 'bg-sticky-green', 'bg-sticky-blue']

/** An example-prompt chip in the AI dialogs: a small sticky note, one colour per position. */
export function aiExampleChipClass(index: number): string {
  return `border-2 border-ink px-2.5 py-1 text-xs font-medium text-ink shadow-card transition-transform hover:-translate-y-0.5 ${
    EXAMPLE_COLORS[index % EXAMPLE_COLORS.length]
  }`
}
