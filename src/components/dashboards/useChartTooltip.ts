import { useState } from 'react'

export interface TooltipState {
  /** Position in the chart box, in px: the point the tooltip's tail sits on. */
  x: number
  y: number
  label: string
  value: string
}

/**
 * Hover/tap tooltip state for a chart. Marks call `show` with their own anchor point (in
 * chart-box px, which is also the svg's coordinates), so no pointer maths is needed and a
 * tap on touch works the same as a hover.
 */
export function useChartTooltip() {
  const [tip, setTip] = useState<TooltipState | null>(null)
  const markProps = (anchor: TooltipState) => ({
    onPointerEnter: () => setTip(anchor),
    onPointerLeave: () => setTip(null),
    onClick: () => setTip(anchor),
  })
  return { tip, markProps, hide: () => setTip(null) }
}
