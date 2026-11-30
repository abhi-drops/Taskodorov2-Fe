import type { DashboardWidget, GroupBy, QuerySource, WidgetFilter, WidgetQuery, WidgetType } from '../../types/dashboard'

/**
 * The widget editor's sentence ("Show the number of checked notes created in the last 7
 * days, split by group, as a bar chart"): the plain-English phrases it offers, and how
 * each maps to and from a `WidgetQuery`. Pure, no React. Anything a phrase can't say stays
 * in the query untouched and is edited under Advanced.
 */

const sameFilter = (a: WidgetFilter, b: WidgetFilter) =>
  a.field === b.field && a.op === b.op && JSON.stringify(a.value) === JSON.stringify(b.value)

// --- Subjects: what is counted (a source plus the conditions that define it) ---

export interface Subject {
  id: string
  label: string
  source: QuerySource
  filters: WidgetFilter[]
  /** Short form for automatic titles. */
  title: string
}

export const SUBJECTS: Subject[] = [
  { id: 'notes', label: 'all notes', title: 'Notes', source: 'notes', filters: [] },
  { id: 'checked', label: 'checked notes', title: 'Checked notes', source: 'notes', filters: [{ field: 'completed', op: 'eq', value: true }] },
  { id: 'open', label: 'open notes', title: 'Open notes', source: 'notes', filters: [{ field: 'completed', op: 'eq', value: false }] },
  { id: 'counters', label: 'counter notes', title: 'Counters', source: 'notes', filters: [{ field: 'type', op: 'eq', value: 'counter' }] },
  { id: 'lists', label: 'checklist notes', title: 'Checklists', source: 'notes', filters: [{ field: 'type', op: 'eq', value: 'list' }] },
  { id: 'groups', label: 'groups', title: 'Groups', source: 'groups', filters: [] },
  { id: 'checks', label: 'times I checked a note', title: 'Notes checked', source: 'activity', filters: [{ field: 'isCheck', op: 'eq', value: true }] },
  {
    id: 'created',
    label: 'times I added a note',
    title: 'Notes added',
    source: 'activity',
    filters: [
      { field: 'action', op: 'eq', value: 'created' },
      { field: 'entityType', op: 'eq', value: 'note' },
    ],
  },
  { id: 'moves', label: 'times a note moved', title: 'Moves', source: 'activity', filters: [{ field: 'action', op: 'eq', value: 'moved' }] },
  { id: 'deletes', label: 'times something was deleted', title: 'Deletions', source: 'activity', filters: [{ field: 'action', op: 'eq', value: 'deleted' }] },
  { id: 'activity', label: 'everything I did', title: 'Activity', source: 'activity', filters: [] },
]

/** The subject a query matches best (most of its defining conditions present). */
export function detectSubject(query: WidgetQuery): Subject {
  const filters = query.filters ?? []
  const candidates = SUBJECTS.filter((s) => s.source === query.source && s.filters.every((f) => filters.some((g) => sameFilter(f, g))))
  return candidates.sort((a, b) => b.filters.length - a.filters.length)[0] ?? SUBJECTS.find((s) => s.source === query.source)!
}

// --- Time ---

export const TIME_OPTIONS = [
  { id: 'any', label: 'at any time', title: '', value: null },
  { id: '7d', label: 'in the last 7 days', title: 'last 7 days', value: 'now-7d' },
  { id: '30d', label: 'in the last 30 days', title: 'last 30 days', value: 'now-30d' },
  { id: '12w', label: 'in the last 12 weeks', title: 'last 12 weeks', value: 'now-12w' },
  { id: '6m', label: 'in the last 6 months', title: 'last 6 months', value: 'now-6m' },
  { id: '52w', label: 'in the last year', title: 'last year', value: 'now-52w' },
] as const
export type TimeOption = (typeof TIME_OPTIONS)[number]

const isTimeFilter = (f: WidgetFilter) => f.field === 'createdAt' && f.op === 'gt' && TIME_OPTIONS.some((t) => t.value === f.value)

export function detectTime(query: WidgetQuery): TimeOption {
  const f = (query.filters ?? []).find(isTimeFilter)
  return TIME_OPTIONS.find((t) => t.value === f?.value) ?? TIME_OPTIONS[0]
}

// --- Extra conditions ("in group Done", "with priority high") ---

export interface Clause {
  kind: 'group' | 'priority'
  /** Position in `query.filters`, for editing/removing. */
  index: number
  value: string
}

function groupField(source: QuerySource) {
  return source === 'activity' ? 'toGroup' : source === 'groups' ? 'name' : 'group'
}

export const CLAUSE_KINDS: { kind: Clause['kind']; label: string; sources: QuerySource[] }[] = [
  { kind: 'group', label: 'in group', sources: ['notes', 'activity', 'groups'] },
  { kind: 'priority', label: 'with priority', sources: ['notes'] },
]

export function clauseField(kind: Clause['kind'], source: QuerySource) {
  return kind === 'group' ? groupField(source) : 'priority'
}

/**
 * Reads the query's filters into the sentence: which belong to the subject, which is the
 * time phrase, which are simple clauses, and how many are left over for Advanced.
 */
export function readFilters(query: WidgetQuery) {
  const subject = detectSubject(query)
  const clauses: Clause[] = []
  let other = 0
  let timeSeen = false
  ;(query.filters ?? []).forEach((f, index) => {
    if (subject.filters.some((s) => sameFilter(s, f))) return
    if (!timeSeen && isTimeFilter(f)) {
      timeSeen = true
      return
    }
    const kind = CLAUSE_KINDS.find((k) => k.sources.includes(query.source) && clauseField(k.kind, query.source) === f.field)
    if (kind && f.op === 'eq' && typeof f.value === 'string') clauses.push({ kind: kind.kind, index, value: f.value })
    else other++
  })
  return { subject, time: detectTime(query), clauses, other }
}

/** Swaps the subject; switching source drops what doesn't apply to the new one. */
export function setSubject(query: WidgetQuery, next: Subject): WidgetQuery {
  const current = detectSubject(query)
  let filters = (query.filters ?? []).filter((f) => !current.filters.some((s) => sameFilter(s, f)))
  if (next.source !== query.source) filters = filters.filter(isTimeFilter)
  const keepMetric = next.source === query.source || !query.metric || query.metric.agg === 'count' || query.metric.agg === 'percent'
  const keepSplit = !query.groupBy || SPLIT_OPTIONS[next.source].some((o) => o.value === query.groupBy)
  return clean({
    ...query,
    source: next.source,
    filters: [...next.filters, ...filters],
    metric: keepMetric ? query.metric : undefined,
    groupBy: keepSplit ? query.groupBy : undefined,
  })
}

export function setTime(query: WidgetQuery, time: TimeOption): WidgetQuery {
  const filters = (query.filters ?? []).filter((f) => !isTimeFilter(f))
  if (time.value) filters.push({ field: 'createdAt', op: 'gt', value: time.value })
  return clean({ ...query, filters })
}

export function addClause(query: WidgetQuery, kind: Clause['kind'], value: string): WidgetQuery {
  return { ...query, filters: [...(query.filters ?? []), { field: clauseField(kind, query.source), op: 'eq', value }] }
}

export function setClauseValue(query: WidgetQuery, index: number, value: string): WidgetQuery {
  return { ...query, filters: (query.filters ?? []).map((f, i) => (i === index ? { ...f, value } : f)) }
}

export function removeFilter(query: WidgetQuery, index: number): WidgetQuery {
  return clean({ ...query, filters: (query.filters ?? []).filter((_, i) => i !== index) })
}

// --- Measures: "the number", "the completion rate", ... ---

export interface Measure {
  id: string
  label: string
  /** For automatic titles; `null` means "use the subject's title". */
  title: string | null
  metric: WidgetQuery['metric']
}

export const MEASURES: Record<QuerySource, Measure[]> = {
  notes: [
    { id: 'count', label: 'the number', title: null, metric: undefined },
    { id: 'percent', label: 'the percentage', title: '% {subject}', metric: { agg: 'percent' } },
    { id: 'rate', label: 'the completion rate', title: 'Completion rate', metric: { agg: 'avg', field: 'completed' } },
    { id: 'counted', label: 'the total counted', title: 'Total counted', metric: { agg: 'sum', field: 'payload.value' } },
    { id: 'target', label: 'the average progress to target', title: 'Progress to target', metric: { agg: 'avg', field: 'counter.percentToTarget' } },
    { id: 'listDone', label: 'the average checklist progress', title: 'Checklist progress', metric: { agg: 'avg', field: 'list.percentDone' } },
    { id: 'items', label: 'the checklist items done', title: 'Checklist items done', metric: { agg: 'sum', field: 'list.doneCount' } },
  ],
  groups: [
    { id: 'count', label: 'the number', title: null, metric: undefined },
    { id: 'notes', label: 'the notes in', title: 'Notes', metric: { agg: 'sum', field: 'noteCount' } },
    { id: 'checked', label: 'the checked notes in', title: 'Checked notes', metric: { agg: 'sum', field: 'completedCount' } },
  ],
  activity: [
    { id: 'count', label: 'the number', title: null, metric: undefined },
    { id: 'percent', label: 'the percentage', title: '% {subject}', metric: { agg: 'percent' } },
  ],
}

export function detectMeasure(query: WidgetQuery): Measure | null {
  const m = query.metric
  return (
    MEASURES[query.source].find((x) =>
      !x.metric ? !m || m.agg === 'count' : m?.agg === x.metric.agg && (m?.field ?? null) === (x.metric.field ?? null),
    ) ?? null
  )
}

// --- Split and chart type ---

export const SPLIT_OPTIONS: Record<QuerySource, { value: GroupBy; label: string }[]> = {
  notes: [
    { value: 'group', label: 'group' },
    { value: 'priority', label: 'priority' },
    { value: 'type', label: 'note type' },
    { value: 'completed', label: 'checked or open' },
    { value: 'day', label: 'day created' },
    { value: 'week', label: 'week created' },
    { value: 'month', label: 'month created' },
  ],
  groups: [
    { value: 'group', label: 'group' },
    { value: 'month', label: 'month created' },
  ],
  activity: [
    { value: 'action', label: 'kind of action' },
    { value: 'type', label: 'note or group' },
    { value: 'group', label: 'group' },
    { value: 'day', label: 'day' },
    { value: 'week', label: 'week' },
    { value: 'month', label: 'month' },
  ],
}

export const TYPE_PHRASES: Record<WidgetType, string> = {
  stat: 'a number card',
  bar: 'a bar chart',
  line: 'a line chart',
  area: 'an area chart',
  pie: 'a pie chart',
  donut: 'a donut chart',
  progress: 'progress bars',
  table: 'a table',
  list: 'a top list',
  heatmap: 'a calendar heatmap',
  text: 'text',
}

const TIME_SPLITS: GroupBy[] = ['day', 'week', 'month']

/** A one-line nudge when the chart type and the split don't go together, with a fix. */
export function typeHint(type: WidgetType, query: WidgetQuery): { text: string; fix: Partial<WidgetQuery> } | null {
  const timeSplit = query.groupBy !== undefined && TIME_SPLITS.includes(query.groupBy)
  if (type === 'heatmap' && query.groupBy !== 'day') return { text: 'A calendar heatmap needs a split by day.', fix: { groupBy: 'day' } }
  if ((type === 'line' || type === 'area') && !timeSplit)
    return { text: 'Line and area charts show change over time: split by day, week or month.', fix: { groupBy: query.source === 'groups' ? 'month' : 'day' } }
  if (['bar', 'pie', 'donut', 'progress', 'table', 'list'].includes(type) && !query.groupBy)
    // Things that happened read best over time; notes and groups by their first category.
    return {
      text: 'This chart compares things: pick something to split by.',
      fix: { groupBy: query.source === 'activity' ? 'day' : SPLIT_OPTIONS[query.source][0].value },
    }
  return null
}

// --- Titles ---

/** The title the sentence suggests ("Checked notes per group, last 7 days"). */
export function autoTitle(query: WidgetQuery | undefined): string {
  if (!query) return ''
  const { subject, time } = readFilters(query)
  const measure = detectMeasure(query)
  const base = measure?.title ? measure.title.replace('{subject}', subject.label) : subject.title
  const split = query.groupBy ? SPLIT_OPTIONS[query.source].find((o) => o.value === query.groupBy)?.label : undefined
  const splitText = split ? (TIME_SPLITS.includes(query.groupBy!) ? ` per ${split.replace(' created', '')}` : ` by ${split}`) : ''
  return `${base}${splitText}${time.title ? `, ${time.title}` : ''}`
}

// --- Quick starts ---

export interface QuickStart {
  label: string
  type: WidgetType
  query: WidgetQuery
}

export const QUICK_STARTS: QuickStart[] = [
  { label: 'Tasks done this week', type: 'stat', query: { source: 'activity', filters: [{ field: 'isCheck', op: 'eq', value: true }, { field: 'createdAt', op: 'gt', value: 'now-7d' }] } },
  { label: 'Open notes', type: 'stat', query: { source: 'notes', filters: [{ field: 'completed', op: 'eq', value: false }] } },
  { label: 'Completion rate', type: 'stat', query: { source: 'notes', metric: { agg: 'avg', field: 'completed' } } },
  { label: 'Notes per group', type: 'bar', query: { source: 'notes', groupBy: 'group' } },
  { label: 'Priority split', type: 'donut', query: { source: 'notes', groupBy: 'priority' } },
  { label: 'Checks per day', type: 'bar', query: { source: 'activity', filters: [{ field: 'isCheck', op: 'eq', value: true }, { field: 'createdAt', op: 'gt', value: 'now-30d' }], groupBy: 'day' } },
  { label: 'Counter progress', type: 'progress', query: { source: 'notes', filters: [{ field: 'type', op: 'eq', value: 'counter' }], groupBy: 'group', metric: { agg: 'avg', field: 'counter.percentToTarget' } } },
  { label: 'Activity calendar', type: 'heatmap', query: { source: 'activity', filters: [{ field: 'createdAt', op: 'gt', value: 'now-52w' }], groupBy: 'day' } },
]

/** Whether the widget's title is still the one the sentence suggested (so it may follow). */
export function titleFollowsSentence(widget: DashboardWidget): boolean {
  return widget.title.trim() === '' || widget.title === autoTitle(widget.query)
}

function clean(query: WidgetQuery): WidgetQuery {
  const q = { ...query }
  if (q.filters && q.filters.length === 0) delete q.filters
  for (const key of Object.keys(q) as (keyof WidgetQuery)[]) if (q[key] === undefined) delete q[key]
  return q
}
