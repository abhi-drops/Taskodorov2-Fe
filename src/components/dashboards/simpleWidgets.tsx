import { Markdown } from '../ui/Markdown'
import { formatValue } from '../../lib/dashboards/query'
import { seriesColor } from '../../lib/dashboards/palette'
import { findField } from '../../lib/dashboards/fields'
import type { WidgetProps } from './widgetTypes'
import { useCountUp } from './useCountUp'
import { PATTERN_STYLE } from '../../lib/dashboards/patterns'

const GROUP_BY_LABELS: Record<string, string> = {
  group: 'Group',
  priority: 'Priority',
  type: 'Type',
  completed: 'Checked',
  action: 'Action',
  day: 'Day',
  week: 'Week',
  month: 'Month',
}

function metricLabel({ widget }: Pick<WidgetProps, 'widget'>): string {
  const metric = widget.query?.metric
  if (metric?.agg === 'percent') return 'Share of all'
  if (!metric || metric.agg === 'count' || !metric.field) return 'Count'
  const field = findField(widget.query!.source, metric.field)
  const agg = { sum: 'Total', avg: 'Average', min: 'Lowest', max: 'Highest', count: 'Count', percent: 'Share' }[metric.agg]
  return `${agg} ${field?.label.toLowerCase() ?? metric.field}`
}

/**
 * The number on a stat card. The card itself (its sticky colour and title) is drawn by
 * `WidgetFrame`, so this is only the figure and the "+N this week" chip.
 */
export function StatWidget({ result, thisWeek }: WidgetProps) {
  const total = useCountUp(result.total)
  return (
    <div className="flex min-h-0 flex-1 flex-wrap items-end gap-x-2.5 gap-y-1">
      <span className="dash-pop-lg truncate font-display text-4xl font-bold leading-none text-black tabular-nums">{formatValue(total, result.format)}</span>
      {thisWeek !== undefined && thisWeek > 0 && (
        <span className="dash-pop mb-0.5 shrink-0 rounded-card border-2 border-ink bg-white px-1.5 text-xs font-medium text-ink">
          +{formatValue(thisWeek, result.format)} this week
        </span>
      )}
    </div>
  )
}

export function ProgressWidget({ widget, result }: WidgetProps) {
  const percent = result.format === 'percent'
  const denominator = percent ? 100 : Math.max(1, ...result.rows.map((r) => r.value))
  const rows = result.rows
  if (rows.length === 0) return <p className="m-auto text-sm text-muted">No data yet</p>
  return (
    <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
      {rows.map((row, i) => {
        const fraction = Math.min(1, Math.max(0, row.value / denominator))
        return (
          <li key={row.key} className="group/row flex flex-col gap-1">
            <div className="flex justify-between gap-2 text-xs">
              <span className="origin-left truncate text-body transition-transform duration-150 group-hover/row:scale-105 motion-reduce:transition-none">{row.key === 'all' ? widget.title : row.label}</span>
              <span className="origin-right shrink-0 font-medium text-fg transition-transform duration-150 group-hover/row:scale-110 motion-reduce:transition-none">{formatValue(row.value, result.format)}</span>
            </div>
            <div
              className="h-3 border-2 border-line bg-hairline"
              role="progressbar"
              aria-label={row.label}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(fraction * 100)}
            >
              <div
                className="dash-progress dash-pattern dash-pattern-full h-full"
                style={{
                  ...PATTERN_STYLE,
                  width: `${fraction * 100}%`,
                  background: seriesColor(widget.style, i, rows.length === 1),
                  ['--enter-delay' as string]: `${Math.min(i, 10) * 40}ms`,
                }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export function TableWidget({ widget, result }: WidgetProps) {
  const groupBy = widget.query?.groupBy
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <table className="w-full min-w-[12rem] text-left text-sm">
        <thead>
          <tr className="border-b-2 border-line text-xs text-muted">
            <th className="py-1 pr-3 font-medium">{groupBy ? GROUP_BY_LABELS[groupBy] : 'All'}</th>
            <th className="py-1 text-right font-medium">{metricLabel({ widget })}</th>
          </tr>
        </thead>
        <tbody>
          {result.rows.map((row) => (
            <tr key={row.key} className="border-b border-hairline transition-colors hover:bg-hairline">
              <td className="max-w-[16rem] truncate py-1.5 pr-3 text-body">{row.label}</td>
              <td className="py-1.5 text-right font-medium text-fg">{formatValue(row.value, result.format)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {result.rows.length === 0 && <p className="pt-3 text-center text-sm text-muted">No data yet</p>}
    </div>
  )
}

export function ListWidget({ widget, result }: WidgetProps) {
  if (result.rows.length === 0) return <p className="m-auto text-sm text-muted">No data yet</p>
  return (
    <ol className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-1" aria-label={widget.title}>
      {result.rows.map((row, i) => (
        <li key={row.key} className="dash-grow-text flex items-center gap-2 text-sm">
          <span
            className="flex h-5 w-5 shrink-0 items-center justify-center border-2 border-ink font-display text-[11px] font-bold text-black"
            style={{ background: seriesColor(widget.style, i, !!widget.style?.color) }}
          >
            {i + 1}
          </span>
          <span className="min-w-0 flex-1 truncate text-body">{row.label}</span>
          <span className="origin-right shrink-0 font-medium text-fg transition-transform duration-150 group-hover/row:scale-110 motion-reduce:transition-none">{formatValue(row.value, result.format)}</span>
        </li>
      ))}
    </ol>
  )
}

export function TextWidget({ widget }: WidgetProps) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto text-sm text-body">
      <Markdown source={widget.text ?? ''} />
    </div>
  )
}
