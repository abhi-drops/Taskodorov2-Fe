import { formatValue, type QueryResult } from '../../lib/dashboards/query'
import type { TooltipState } from './useChartTooltip'

/**
 * Text equivalent of a chart for screen readers: its data as a visually hidden table.
 * The `sr-only` sits on a wrapper, not the table: a `<caption>` is laid out outside the
 * table's own box, so hiding the table alone left the caption (the widget title) printed
 * over the chart.
 */
export function SrDataTable({ title, result }: { title: string; result: QueryResult }) {
  return (
    <div className="sr-only">
      <table>
        <caption>{title}</caption>
        <tbody>
          {result.rows.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              <td>{formatValue(row.value, result.format)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ChartLegend({ items }: { items: { key: string; label: string; color: string; value?: string }[] }) {
  return (
    <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-body">
      {items.map((item) => (
        <li key={item.key} className="dash-grow-text flex min-w-0 items-center gap-1.5">
          <span className="h-3 w-3 shrink-0 border-2 border-line" style={{ background: item.color }} />
          <span className="max-w-[10rem] truncate">{item.label}</span>
          {item.value !== undefined && <span className="font-medium text-fg">{item.value}</span>}
        </li>
      ))}
    </ul>
  )
}

/** A small ink-edged chip above the hovered mark; kept inside the chart box. */
export function ChartTooltip({ tip, width }: { tip: TooltipState | null; width: number }) {
  if (!tip) return null
  const x = Math.min(Math.max(tip.x, 56), Math.max(56, width - 56))
  const below = tip.y < 40
  return (
    <div
      role="status"
      className={`pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-card border-2 border-ink bg-white px-2 py-1 text-xs text-black shadow-card ${
        below ? 'translate-y-2' : '-translate-y-[calc(100%+8px)]'
      }`}
      style={{ left: x, top: tip.y }}
    >
      <span className="text-slate-600">{tip.label}</span> <span className="font-display font-bold">{tip.value}</span>
    </div>
  )
}

/**
 * The SVG version of the dashboard fill pattern (`lib/dashboards/patterns.ts`), for one svg:
 * the id is prefixed with `id` (from `useId`) so two charts on a page never share it.
 */
export function PatternDefs({ id }: { id: string }) {
  return (
    <defs>
      <pattern id={`${id}-stripes`} width={9} height={9} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        {/* Two lines one tile apart, so the hover drift (a 9px slide) loops seamlessly. */}
        <g className="dash-stripe-tile">
          <line x1={0} y1={0} x2={0} y2={9} stroke="#000" strokeOpacity={0.11} strokeWidth={2} />
          <line x1={-9} y1={0} x2={-9} y2={9} stroke="#000" strokeOpacity={0.11} strokeWidth={2} />
        </g>
      </pattern>
    </defs>
  )
}
