import { formatValue, type QueryResult } from './query'

/** Round axis maximum and ~4 ticks for a value range starting at 0. */
export function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1]
  const rough = max / count
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough) ?? rough
  const ticks: number[] = []
  for (let t = 0; t <= max + step * 0.001; t += step) ticks.push(t)
  if (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step)
  return ticks
}

/** A one-line summary for a chart's `aria-label`. */
export function chartSummary(title: string, result: QueryResult): string {
  const top = [...result.rows].sort((a, b) => b.value - a.value)[0]
  if (!top) return `${title}: no data`
  return `${title}: ${result.rows.length} values, highest ${top.label} at ${formatValue(top.value, result.format)}`
}
