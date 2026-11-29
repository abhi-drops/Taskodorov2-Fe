import type { CSSProperties } from 'react'

/**
 * The dashboard fill pattern: faint diagonal ink stripes laid over every sticky fill (stat
 * cards, bars, slices, progress bars). One pattern everywhere, on purpose: colour is what
 * tells items apart, and the texture is just the dashboards' "material", so similar things
 * always look alike (an earlier version gave each series its own pattern, which read as
 * inconsistent). Ink at 11% keeps black text readable on top; cards also fade the stripes
 * out under their text (`.dash-pattern` in index.css), and chart labels get a halo in the
 * fill colour.
 */
const INK = 'rgba(0, 0, 0, 0.11)'

/** CSS variables for an element with the `dash-pattern` class. */
export const PATTERN_STYLE = {
  '--pattern': `repeating-linear-gradient(135deg, ${INK} 0 2px, transparent 2px 9px)`,
  // One seamless tile (9px stripe period across 135° = 9·√2 along each axis), so the hover
  // drift in index.css can loop without a seam.
  '--pattern-size': '12.728px 12.728px',
} as CSSProperties

/** `fill` for the SVG version, defined by `<PatternDefs id>` in the same svg. */
export function patternUrl(id: string): string {
  return `url(#${id}-stripes)`
}
