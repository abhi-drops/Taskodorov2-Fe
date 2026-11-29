import { useMemo } from 'react'
import type { DashboardWidget, WidgetQuery } from '../../types/dashboard'
import type { DashboardData, FieldContext } from '../../lib/dashboards/fields'
import { QueryError, runQuery, type QueryResult } from '../../lib/dashboards/query'
import { WIDGET_REGISTRY } from './widgetRegistry'

/** Sunday, like the Diary calendar. */
const WEEK_START = 0

const EMPTY_RESULT: QueryResult = { rows: [], total: 0, format: 'number', timeSeries: false }

export type WidgetOutcome =
  | { result: QueryResult; thisWeek?: number; error?: undefined }
  | { result?: undefined; thisWeek?: undefined; error: string }

/** Results per loaded data set, keyed by query; a new load starts a fresh cache. */
const cache = new WeakMap<FieldContext, Map<string, WidgetOutcome>>()

/** A stat card's "+N this week": only for plain counts and sums, where adding up makes sense. */
function weekQuery(widget: DashboardWidget): WidgetQuery | null {
  const q = widget.query
  if (widget.type !== 'stat' || !q) return null
  const agg = q.metric?.agg ?? 'count'
  if (agg !== 'count' && agg !== 'sum') return null
  const filters = (q.filters ?? []).filter((f) => f.field !== 'createdAt')
  return { ...q, groupBy: undefined, filters: [...filters, { field: 'createdAt', op: 'gt', value: 'now-7d' }] }
}

/**
 * Every widget's query result, memoized per widget on its query (plus fold setting) and
 * the loaded data, so editing one widget doesn't rerun the other 39.
 */
export function useWidgetResults(widgets: DashboardWidget[], data: DashboardData | null, fields: FieldContext | null) {
  return useMemo(() => {
    const out = new Map<string, WidgetOutcome>()
    if (!data || !fields) return out
    let byKey = cache.get(fields)
    if (!byKey) {
      byKey = new Map()
      cache.set(fields, byKey)
    }
    for (const widget of widgets) {
      if (!widget.query) {
        out.set(widget.id, { result: EMPTY_RESULT })
        continue
      }
      const foldAfter = WIDGET_REGISTRY[widget.type]?.foldAfter
      const key = `${widget.type}|${foldAfter}|${JSON.stringify(widget.query)}`
      let outcome = byKey.get(key)
      if (!outcome) {
        const ctx = { now: fields.now, weekStart: WEEK_START as 0, fields, foldAfter }
        try {
          const result = runQuery(widget.query, data, ctx)
          const week = weekQuery(widget)
          outcome = { result, thisWeek: week ? runQuery(week, data, ctx).total : undefined }
        } catch (e) {
          outcome = { error: e instanceof QueryError ? e.message : "This widget couldn't be shown" }
        }
        byKey.set(key, outcome)
      }
      out.set(widget.id, outcome)
    }
    return out
  }, [widgets, data, fields])
}
