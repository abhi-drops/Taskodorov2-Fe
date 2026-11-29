import { useMemo } from 'react'
import type { DashboardWidget } from '../../types/dashboard'
import type { DashboardData, FieldContext } from '../../lib/dashboards/fields'
import { QueryError, runQuery, type QueryResult } from '../../lib/dashboards/query'
import { WIDGET_REGISTRY } from './widgetRegistry'

/** Sunday, like the Diary calendar. */
const WEEK_START = 0

const EMPTY_RESULT: QueryResult = { rows: [], total: 0, format: 'number', timeSeries: false }

export type WidgetOutcome = { result: QueryResult; error?: undefined } | { result?: undefined; error: string }

/** Results per loaded data set, keyed by query; a new load starts a fresh cache. */
const cache = new WeakMap<FieldContext, Map<string, WidgetOutcome>>()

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
        try {
          outcome = { result: runQuery(widget.query, data, { now: fields.now, weekStart: WEEK_START, fields, foldAfter }) }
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
