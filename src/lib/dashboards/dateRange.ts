import type { DashboardConfig, DashboardWidget } from '../../types/dashboard'

/**
 * The dashboard view's date-range switch: a view-only override, never saved. It only
 * touches time-based widgets (a day/week/month split, a `createdAt` filter, or the
 * activity history): their `createdAt` filters are replaced by "created in the last N
 * days", or dropped for "All time". Totals like "notes" are left as configured.
 */
export type DateRange = 'saved' | '7d' | '30d' | '90d' | 'all'

export const DATE_RANGE_OPTIONS: { value: DateRange; label: string }[] = [
  { value: 'saved', label: 'As saved' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: 'all', label: 'All time' },
]

const TIME_GROUPS = ['day', 'week', 'month']

export function isTimeBased(widget: DashboardWidget): boolean {
  const q = widget.query
  if (!q) return false
  return (
    q.source === 'activity' ||
    (q.groupBy !== undefined && TIME_GROUPS.includes(q.groupBy)) ||
    (q.filters ?? []).some((f) => f.field === 'createdAt')
  )
}

export function applyDateRange(widget: DashboardWidget, range: DateRange): DashboardWidget {
  if (range === 'saved' || !widget.query || !isTimeBased(widget)) return widget
  const filters = (widget.query.filters ?? []).filter((f) => f.field !== 'createdAt')
  if (range !== 'all') filters.push({ field: 'createdAt', op: 'gt', value: `now-${range}` })
  return { ...widget, query: { ...widget.query, filters } }
}

export function applyDateRangeToConfig(config: DashboardConfig, range: DateRange): DashboardConfig {
  if (range === 'saved') return config
  return { ...config, widgets: config.widgets.map((w) => applyDateRange(w, range)) }
}
