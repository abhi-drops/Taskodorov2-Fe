import { addDays, addMonths, addWeeks, format, startOfDay, startOfMonth, startOfWeek } from 'date-fns'
import type { GroupBy, QuerySource, WidgetFilter, WidgetQuery } from '../../types/dashboard'
import { findField, rowsFor, type DashboardData, type FieldContext, type FieldDef, type FieldValue } from './fields'

/**
 * The dashboard query engine (docs/feat-dashboards.md, "Query engine"): a pure function
 * over already-loaded arrays — no React, no DB. Pipeline: pick the source, apply
 * filters, bucket by `groupBy`, aggregate with `metric` (default count), sort, limit.
 */

export interface QueryRow {
  key: string
  label: string
  value: number
}

export interface QueryResult {
  rows: QueryRow[]
  /** The metric over every matching row (not just the rows kept by `limit`). */
  total: number
  /** `percent`: values are 0-100. */
  format: 'number' | 'percent'
  /** The groupBy was a time bucket, so rows are in time order with gaps filled. */
  timeSeries: boolean
}

export interface QueryContext {
  now: number
  /** 0 = Sunday (the Diary calendar's convention), 1 = Monday. */
  weekStart: 0 | 1
  fields: FieldContext
  /** Fold rows past this many into one "Other" row (charts). */
  foldAfter?: number
}

/** A widget whose query names a field (or groupBy) this app doesn't have. */
export class QueryError extends Error {}

const TIME_GROUPS: GroupBy[] = ['day', 'week', 'month']
const MAX_TIME_BUCKETS = 400
const PRIORITY_ORDER = ['low', 'normal', 'medium', 'high']

function fieldOrThrow(source: QuerySource, path: string): FieldDef {
  const field = findField(source, path)
  if (!field) throw new QueryError(`Field "${path}" is no longer available`)
  return field
}

/** "now", "now-7d", "now-2w", "now-3m", "now-12h", an ISO date or epoch ms → epoch ms. */
export function parseDateValue(value: unknown, now: number): number | null {
  if (typeof value === 'number') return value
  if (typeof value !== 'string') return null
  const rel = /^now(?:-(\d+)([hdwm]))?$/.exec(value.trim())
  if (rel) {
    if (!rel[1]) return now
    const n = Number(rel[1])
    const unit = rel[2]
    if (unit === 'h') return now - n * 3_600_000
    if (unit === 'd') return startOfDay(addDays(now, -n)).getTime()
    if (unit === 'w') return startOfDay(addWeeks(now, -n)).getTime()
    return startOfDay(addMonths(now, -n)).getTime()
  }
  const parsed = Date.parse(value)
  return Number.isNaN(parsed) ? null : parsed
}

function normalize(field: FieldDef, value: unknown, now: number): FieldValue {
  if (value === null || value === undefined) return null
  if (field.kind === 'date') return parseDateValue(value, now)
  if (field.kind === 'number') return typeof value === 'number' ? value : Number(value)
  if (field.kind === 'boolean') return value === true || value === 'true' || value === 1 || value === '1'
  return String(value)
}

function compare(a: FieldValue, b: FieldValue): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b))
}

function matches(filter: WidgetFilter, field: FieldDef, row: unknown, ctx: QueryContext): boolean {
  const actual = field.get(row as never, ctx.fields)
  const list = Array.isArray(filter.value) ? filter.value : [filter.value]
  const values = list.map((v) => normalize(field, v, ctx.now))
  const value = values[0]
  const eq = (v: FieldValue) =>
    field.kind === 'text' || field.kind === 'category'
      ? String(actual ?? '').toLowerCase() === String(v ?? '').toLowerCase()
      : actual === v
  switch (filter.op) {
    case 'eq':
      return eq(value)
    case 'neq':
      return !eq(value)
    case 'in':
      return values.some(eq)
    case 'gt':
      return actual !== null && value !== null && compare(actual, value) > 0
    case 'lt':
      return actual !== null && value !== null && compare(actual, value) < 0
    case 'between':
      return (
        actual !== null &&
        values[0] !== null &&
        values[1] !== null &&
        compare(actual, values[0]) >= 0 &&
        compare(actual, values[1]) <= 0
      )
  }
}

interface Bucket {
  key: string
  label: string
  /** Sort position for buckets with a natural order (priority, time). */
  order?: number
}

function titleCase(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ')
}

function timeBucketStart(time: number, groupBy: GroupBy, weekStart: 0 | 1): Date {
  if (groupBy === 'day') return startOfDay(time)
  if (groupBy === 'week') return startOfWeek(time, { weekStartsOn: weekStart })
  return startOfMonth(time)
}

function timeBucket(start: Date, groupBy: GroupBy): Bucket {
  const key = format(start, 'yyyy-MM-dd')
  const label = groupBy === 'month' ? format(start, 'MMM yyyy') : format(start, 'MMM d')
  return { key, label, order: start.getTime() }
}

function nextBucket(start: Date, groupBy: GroupBy): Date {
  if (groupBy === 'day') return addDays(start, 1)
  if (groupBy === 'week') return addWeeks(start, 1)
  return addMonths(start, 1)
}

/** The bucket a row falls in, or null to leave it out (e.g. a note with no group name). */
function bucketFor(row: unknown, source: QuerySource, groupBy: GroupBy, ctx: QueryContext): Bucket | null {
  const get = (path: string) => fieldOrThrow(source, path).get(row as never, ctx.fields)

  if (TIME_GROUPS.includes(groupBy)) {
    const time = get('createdAt') as number | null
    return time === null ? null : timeBucket(timeBucketStart(time, groupBy, ctx.weekStart), groupBy)
  }

  let raw: FieldValue
  switch (groupBy) {
    case 'group':
      raw = source === 'notes' ? get('group') : source === 'groups' ? get('name') : (get('toGroup') ?? get('fromGroup'))
      break
    case 'priority':
      if (source !== 'notes') throw new QueryError('Group by priority needs the notes source')
      raw = get('priority')
      return raw === null ? null : { key: String(raw), label: titleCase(String(raw)), order: PRIORITY_ORDER.indexOf(String(raw)) }
    case 'type':
      if (source === 'groups') throw new QueryError('Group by type needs the notes or activity source')
      raw = source === 'notes' ? get('type') : get('entityType')
      break
    case 'completed':
      if (source !== 'notes') throw new QueryError('Group by checked needs the notes source')
      raw = get('completed')
      return raw ? { key: 'true', label: 'Checked', order: 1 } : { key: 'false', label: 'Open', order: 0 }
    case 'action':
      if (source !== 'activity') throw new QueryError('Group by action needs the activity source')
      raw = get('action')
      break
    default:
      raw = null
  }
  if (raw === null || raw === '') return null
  return { key: String(raw), label: groupBy === 'group' ? String(raw) : titleCase(String(raw)) }
}

/** The lower bound of a filter on `createdAt` (what time buckets are made from), if any. */
function timeRangeStart(query: WidgetQuery, ctx: QueryContext): number | null {
  let start: number | null = null
  for (const f of query.filters ?? []) {
    if (f.field !== 'createdAt' || (f.op !== 'gt' && f.op !== 'between')) continue
    const bound = parseDateValue(Array.isArray(f.value) ? f.value[0] : f.value, ctx.now)
    if (bound !== null && bound <= ctx.now) start = Math.max(start ?? bound, bound)
  }
  return start
}

function aggregate(rows: unknown[], query: WidgetQuery, field: FieldDef | null, ctx: QueryContext, sourceSize: number): number {
  const agg = query.metric?.agg ?? 'count'
  // Share of every row in the source (before filters), so "% abandoned" = the abandoned
  // group's notes / all notes. Grouped, each bucket is its own share of that same total.
  if (agg === 'percent') return sourceSize === 0 ? 0 : (rows.length / sourceSize) * 100
  if (agg === 'count' || !field) return rows.length
  const values: number[] = []
  for (const row of rows) {
    const v = field.get(row as never, ctx.fields)
    if (typeof v === 'number' && Number.isFinite(v)) values.push(v)
    else if (typeof v === 'boolean') values.push(v ? 1 : 0)
  }
  if (values.length === 0) return 0
  if (agg === 'sum') return values.reduce((a, b) => a + b, 0)
  if (agg === 'min') return Math.min(...values)
  if (agg === 'max') return Math.max(...values)
  const avg = values.reduce((a, b) => a + b, 0) / values.length
  // The average of a yes/no field is a rate: shown as a percentage.
  return field.kind === 'boolean' ? avg * 100 : avg
}

export function runQuery(query: WidgetQuery, data: DashboardData, ctx: QueryContext): QueryResult {
  const source = query.source
  const filters = (query.filters ?? []).map((f) => ({ filter: f, field: fieldOrThrow(source, f.field) }))
  const isShare = query.metric?.agg === 'percent'
  const metricField = query.metric?.field && query.metric.agg !== 'count' && !isShare ? fieldOrThrow(source, query.metric.field) : null
  const percent = isShare || (!!metricField && (metricField.percent || (metricField.kind === 'boolean' && query.metric?.agg === 'avg')))

  const sourceRows = rowsFor(source, data)
  const sourceSize = sourceRows.length
  const matching = sourceRows.filter((row) => filters.every(({ filter, field }) => matches(filter, field, row, ctx)))
  const total = aggregate(matching, query, metricField, ctx, sourceSize)
  const resultFormat = percent ? 'percent' : 'number'

  if (!query.groupBy) {
    return { rows: [{ key: 'all', label: 'All', value: total }], total, format: resultFormat, timeSeries: false }
  }

  const groupBy = query.groupBy
  const isTime = TIME_GROUPS.includes(groupBy)
  const buckets = new Map<string, { bucket: Bucket; rows: unknown[] }>()
  for (const row of matching) {
    const bucket = bucketFor(row, source, groupBy, ctx)
    if (!bucket) continue
    const entry = buckets.get(bucket.key) ?? { bucket, rows: [] }
    entry.rows.push(row)
    buckets.set(bucket.key, entry)
  }

  // Line/area charts shouldn't skip days: fill every bucket from the first one (or the
  // start of a "created after" filter, so "last 30 days" shows all 30) up to now, capped
  // to the most recent MAX_TIME_BUCKETS.
  const rangeStart = timeRangeStart(query, ctx)
  if (isTime && (buckets.size > 0 || rangeStart !== null)) {
    const orders = [...buckets.values()].map((b) => b.bucket.order ?? 0)
    if (rangeStart !== null) orders.push(timeBucketStart(rangeStart, groupBy, ctx.weekStart).getTime())
    const last = Math.max(timeBucketStart(ctx.now, groupBy, ctx.weekStart).getTime(), ...orders)
    let cursor = new Date(Math.min(...orders))
    const filled: Bucket[] = []
    while (cursor.getTime() <= last) {
      filled.push(timeBucket(cursor, groupBy))
      if (filled.length > MAX_TIME_BUCKETS) filled.shift()
      cursor = nextBucket(cursor, groupBy)
    }
    const windowed = new Map<string, { bucket: Bucket; rows: unknown[] }>()
    for (const bucket of filled) windowed.set(bucket.key, buckets.get(bucket.key) ?? { bucket, rows: [] })
    buckets.clear()
    for (const [key, entry] of windowed) buckets.set(key, entry)
  }

  let rows = [...buckets.values()].map(({ bucket, rows: bucketRows }) => ({
    key: bucket.key,
    label: bucket.label,
    value: aggregate(bucketRows, query, metricField, ctx, sourceSize),
    order: bucket.order,
  }))

  if (query.sort) {
    const dir = query.sort.dir === 'asc' ? 1 : -1
    rows.sort((a, b) =>
      query.sort!.by === 'value'
        ? (a.value - b.value) * dir
        : (a.order !== undefined && b.order !== undefined ? a.order - b.order : a.label.localeCompare(b.label)) * dir,
    )
  } else if (rows.every((r) => r.order !== undefined)) {
    rows.sort((a, b) => a.order! - b.order!)
  } else {
    rows.sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
  }

  if (query.limit) rows = isTime && !query.sort ? rows.slice(-query.limit) : rows.slice(0, query.limit)

  const agg = query.metric?.agg ?? 'count'
  if (ctx.foldAfter && !isTime && rows.length > ctx.foldAfter && (agg === 'count' || agg === 'sum')) {
    const kept = rows.slice(0, ctx.foldAfter - 1)
    const rest = rows.slice(ctx.foldAfter - 1)
    kept.push({ key: '__other', label: 'Other', value: rest.reduce((a, r) => a + r.value, 0), order: undefined })
    rows = kept
  }

  return {
    rows: rows.map(({ key, label, value }) => ({ key, label, value })),
    total,
    format: resultFormat,
    timeSeries: isTime,
  }
}

export function formatValue(value: number, fmt: QueryResult['format']): string {
  if (fmt === 'percent') return `${Math.round(value)}%`
  if (Number.isInteger(value)) return value.toLocaleString()
  return value.toLocaleString(undefined, { maximumFractionDigits: 1 })
}
