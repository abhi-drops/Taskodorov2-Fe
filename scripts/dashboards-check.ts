// Sanity checks for the dashboards query engine and validator (there is no test runner in
// this repo). Bundles with Vite's own rolldown, then runs under node:
//   node node_modules/rolldown/bin/cli.mjs scripts/dashboards-check.ts --platform node --format esm -o node_modules/.cache/dashboards-check.mjs && node node_modules/.cache/dashboards-check.mjs
import assert from 'node:assert/strict'
import { runQuery, parseDateValue } from '../src/lib/dashboards/query'
import { buildFieldContext, type DashboardData } from '../src/lib/dashboards/fields'
import { validateDashboardConfig } from '../src/lib/dashboards/validate'
import { DASHBOARD_PRESETS } from '../src/lib/dashboards/presets'
import { applyDateRange, isTimeBased } from '../src/lib/dashboards/dateRange'
import { autoSpot } from '../src/lib/dashboards/editConfig'
import { SUBJECTS, TIME_OPTIONS, QUICK_STARTS, addClause, autoTitle, readFilters, setSubject, setTime } from '../src/lib/dashboards/sentence'
import type { Note } from '../src/types/note'
import type { Group } from '../src/types/group'
import type { ActivityEvent } from '../src/lib/db/eventLog'
import type { WidgetQuery } from '../src/types/dashboard'

const DAY = 86_400_000
const now = new Date(2026, 10, 29, 12).getTime() // Sun 29 Nov 2026, local noon

function group(id: string, name: string): Group {
  return {
    id, workspaceId: 'ws', name, position: 0, sortedBy: 'manual', noteColorMode: 'manual', onCheckMoveToGroupId: null,
    resetOnMove: false, hideAfterMode: 'never', hideAfterAmount: 1, hideAfterUnit: 'days', createdAt: now, updatedAt: now, deletedAt: null,
  } as Group
}

function note(partial: Partial<Note> & { id: string; groupId: string }): Note {
  return {
    workspaceId: 'ws', type: 'basic', title: partial.id, description: null, color: null, priority: 'normal', position: 0,
    completed: false, payload: {}, statuses: [], completedAt: null, createdAt: now, updatedAt: now, deletedAt: null, ...partial,
  } as Note
}

function event(id: string, action: ActivityEvent['action'], createdAt: number, extra: Partial<ActivityEvent> = {}): ActivityEvent {
  return { id, workspaceId: 'ws', entityType: 'note', entityId: 'n', action, fromGroupId: null, toGroupId: null, field: null, newValue: null, createdAt, ...extra }
}

const groups = [group('g1', 'Todo'), group('g2', 'Done')]
const notes = [
  note({ id: 'a', groupId: 'g1', priority: 'high' }),
  note({ id: 'b', groupId: 'g1', priority: 'low', completed: true }),
  note({ id: 'c', groupId: 'g2', type: 'counter', payload: { value: 5, step: 1, target: 10 } }),
  note({ id: 'd', groupId: 'g2', type: 'counter', payload: { value: 15, step: 1, target: 10 } }),
  note({
    id: 'e', groupId: 'g2', type: 'list', completed: false,
    payload: { items: [{ id: '1', text: 'x', completed: true, position: 0 }, { id: '2', text: 'y', completed: true, position: 1 }] },
  }),
]
const events = [
  event('e1', 'created', now - 3 * DAY),
  event('e2', 'created', now - 3 * DAY + 1000),
  event('e3', 'created', now),
  event('e4', 'field_changed', now - DAY, { field: 'completed', newValue: '1' }),
  event('e5', 'moved', now - 40 * DAY, { fromGroupId: 'g1', toGroupId: 'g2' }),
]
const data: DashboardData = { notes, groups, events }
const ctx = { now, weekStart: 0 as const, fields: buildFieldContext(data) }
const q = (query: WidgetQuery) => runQuery(query, data, ctx)

// Counts and filters
assert.equal(q({ source: 'notes' }).total, 5)
// A list note with every item checked counts as checked (noteChecked.ts), like the board.
assert.equal(q({ source: 'notes', filters: [{ field: 'completed', op: 'eq', value: true }] }).total, 2)
assert.equal(q({ source: 'notes', filters: [{ field: 'completed', op: 'neq', value: true }] }).total, 3)
assert.equal(q({ source: 'notes', filters: [{ field: 'priority', op: 'in', value: ['high', 'low'] }] }).total, 2)
assert.equal(q({ source: 'notes', filters: [{ field: 'payload.value', op: 'gt', value: 6 }] }).total, 1)
assert.equal(q({ source: 'notes', filters: [{ field: 'payload.value', op: 'lt', value: 6 }] }).total, 1)
assert.equal(q({ source: 'notes', filters: [{ field: 'payload.value', op: 'between', value: [5, 15] }] }).total, 2)
assert.equal(q({ source: 'notes', filters: [{ field: 'group', op: 'eq', value: 'todo' }] }).total, 2)

// Metrics
assert.equal(q({ source: 'notes', metric: { agg: 'sum', field: 'payload.value' } }).total, 20)
assert.equal(q({ source: 'notes', metric: { agg: 'avg', field: 'payload.value' } }).total, 10)
assert.equal(q({ source: 'notes', metric: { agg: 'min', field: 'payload.value' } }).total, 5)
assert.equal(q({ source: 'notes', metric: { agg: 'max', field: 'payload.value' } }).total, 15)
const rate = q({ source: 'notes', metric: { agg: 'avg', field: 'completed' } })
assert.equal(rate.total, 40)
assert.equal(rate.format, 'percent')
assert.equal(q({ source: 'notes', metric: { agg: 'avg', field: 'counter.percentToTarget' } }).total, 75)
// percent: matching rows as a share of every row in the source (2 of 5 notes are in "todo")
const share = q({ source: 'notes', filters: [{ field: 'group', op: 'eq', value: 'todo' }], metric: { agg: 'percent' } })
assert.equal(share.total, 40)
assert.equal(share.format, 'percent')
assert.equal(q({ source: 'notes', metric: { agg: 'percent' } }).total, 100)
assert.equal(q({ source: 'groups', filters: [{ field: 'name', op: 'eq', value: 'nope' }], metric: { agg: 'percent' } }).total, 0)

// Group by
const byPriority = q({ source: 'notes', groupBy: 'priority' })
assert.deepEqual(byPriority.rows.map((r) => r.key), ['low', 'normal', 'high'])
const byGroup = q({ source: 'notes', groupBy: 'group', sort: { by: 'value', dir: 'desc' }, limit: 1 })
assert.deepEqual(byGroup.rows.map((r) => [r.label, r.value]), [['Done', 3]])
assert.equal(byGroup.total, 5)
assert.deepEqual(q({ source: 'groups', groupBy: 'group', metric: { agg: 'sum', field: 'noteCount' } }).rows.map((r) => r.value).sort(), [2, 3])

// Time buckets, with empty days filled up to today
const perDay = q({ source: 'activity', filters: [{ field: 'action', op: 'eq', value: 'created' }], groupBy: 'day' })
assert.equal(perDay.timeSeries, true)
assert.deepEqual(perDay.rows.map((r) => r.value), [2, 0, 0, 1])
const perWeek = q({ source: 'activity', groupBy: 'week' })
assert.equal(perWeek.rows[perWeek.rows.length - 1].key, '2026-11-29') // Sunday week start
assert.equal(perWeek.rows.reduce((a, r) => a + r.value, 0), 5)
const perMonth = q({ source: 'activity', groupBy: 'month' })
assert.deepEqual(perMonth.rows.map((r) => r.key), ['2026-10-01', '2026-11-01'])
assert.equal(q({ source: 'activity', filters: [{ field: 'isCheck', op: 'eq', value: true }] }).total, 1)
assert.equal(q({ source: 'activity', filters: [{ field: 'createdAt', op: 'gt', value: 'now-30d' }] }).total, 4)
assert.equal(parseDateValue('now-1d', now), new Date(2026, 10, 28).getTime())
// A "created after" filter fills buckets from its start, even with no rows that early.
const last7 = q({ source: 'activity', filters: [{ field: 'createdAt', op: 'gt', value: 'now-7d' }], groupBy: 'day' })
assert.equal(last7.rows.length, 8)
assert.equal(last7.rows[0].key, '2026-11-22')

// Unknown fields degrade one widget, with a message
assert.throws(() => q({ source: 'notes', filters: [{ field: 'tags', op: 'eq', value: 'x' }] }), /no longer available/)

// Fold the long tail into "Other"
const folded = runQuery({ source: 'notes', groupBy: 'priority' }, data, { ...ctx, foldAfter: 2 })
assert.deepEqual(folded.rows.map((r) => r.label), ['Low', 'Other'])

// Validator: every preset is valid, and broken configs are rejected
for (const preset of DASHBOARD_PRESETS) {
  const result = validateDashboardConfig(preset.config)
  assert.ok(result.ok, `${preset.id}: ${result.ok ? '' : result.errors.join('; ')}`)
  for (const widget of preset.config.widgets) if (widget.query) q(widget.query)
}
const bad: [unknown, RegExp][] = [
  [null, /config must be an object/],
  [{ version: 2, columns: 12, widgets: [] }, /version must be 1/],
  [{ version: 1, columns: 12, widgets: [{ id: 'a', type: 'bar', title: 't', layout: { x: 10, y: 0, w: 4, h: 2 }, query: { source: 'notes' } }] }, /x \+ w/],
  [{ version: 1, columns: 12, widgets: [{ id: 'a', type: 'bar', title: 't', layout: { x: 0, y: 0, w: 4, h: 2 } }] }, /query is required/],
  [{ version: 1, columns: 12, widgets: [{ id: 'a', type: 'stat', title: 't', layout: { x: 0, y: 0, w: 4, h: 2 }, query: { source: 'notes', metric: { agg: 'sum' } } }] }, /metric.field is required/],
  [{ version: 1, columns: 12, widgets: [{ id: 'a', type: 'stat', title: 't', layout: { x: 0, y: 0, w: 4, h: 2 }, query: { source: 'notes' }, style: { color: '#ff0000' } }] }, /never a hex/],
  [{ version: 1, columns: 12, widgets: [
    { id: 'a', type: 'text', title: 't', layout: { x: 0, y: 0, w: 4, h: 2 } },
    { id: 'a', type: 'text', title: 't', layout: { x: 4, y: 0, w: 4, h: 2 } },
  ] }, /duplicated/],
]
for (const [config, pattern] of bad) {
  const result = validateDashboardConfig(config)
  assert.ok(!result.ok && result.errors.some((e) => pattern.test(e)), `expected ${pattern} for ${JSON.stringify(config)}`)
}

// Date-range switch: only time-based widgets change; their createdAt filters are replaced.
const total = { id: 't', type: 'stat' as const, title: 'Notes', layout: { x: 0, y: 0, w: 3, h: 2 }, query: { source: 'notes' as const } }
const trend = {
  id: 'l', type: 'line' as const, title: 'Created', layout: { x: 0, y: 0, w: 6, h: 4 },
  query: { source: 'activity' as const, groupBy: 'day' as const, filters: [{ field: 'createdAt', op: 'gt' as const, value: 'now-30d' }, { field: 'action', op: 'eq' as const, value: 'created' }] },
}
assert.equal(isTimeBased(total), false)
assert.equal(applyDateRange(total, '7d'), total)
assert.deepEqual(applyDateRange(trend, '7d').query!.filters, [{ field: 'action', op: 'eq', value: 'created' }, { field: 'createdAt', op: 'gt', value: 'now-7d' }])
assert.deepEqual(applyDateRange(trend, 'all').query!.filters, [{ field: 'action', op: 'eq', value: 'created' }])
assert.equal(applyDateRange(trend, 'saved'), trend)

// Sentence model: reads queries back into phrases and edits them without losing conditions.
const doneWeek = QUICK_STARTS[0].query
const read = readFilters(doneWeek)
assert.equal(read.subject.id, 'checks')
assert.equal(read.time.id, '7d')
assert.equal(read.other, 0)
assert.equal(autoTitle(doneWeek), 'Notes checked, last 7 days')
const toNotes = setSubject(doneWeek, SUBJECTS.find((x) => x.id === 'checked')!)
assert.equal(toNotes.source, 'notes')
assert.deepEqual(toNotes.filters, [{ field: 'completed', op: 'eq', value: true }, { field: 'createdAt', op: 'gt', value: 'now-7d' }])
const withGroup = addClause(toNotes, 'group', 'Todo')
assert.deepEqual(readFilters(withGroup).clauses, [{ kind: 'group', index: 2, value: 'Todo' }])
assert.equal(setTime(withGroup, TIME_OPTIONS[0]).filters!.some((f) => f.field === 'createdAt'), false)
assert.equal(autoTitle({ source: 'notes', groupBy: 'group' }), 'Notes by group')
assert.equal(readFilters({ source: 'notes', filters: [{ field: 'title', op: 'eq', value: 'x' }] }).other, 1)
for (const q of QUICK_STARTS) q.query.filters?.forEach((f) => assert.ok(f.field))

// Auto placement: the first free spot from the top left, at the widget's own size.
const grid = (ws: [string, number, number, number, number][]) => ({
  version: 1 as const,
  columns: 12,
  widgets: ws.map(([id, x, y, w, h]) => ({ id, type: 'text' as const, title: id, layout: { x, y, w, h } })),
})
assert.deepEqual(autoSpot(grid([['a', 0, 0, 6, 2], ['b', 6, 4, 6, 2]]), 'b'), { x: 6, y: 0 })
assert.deepEqual(autoSpot(grid([['a', 0, 0, 12, 2], ['b', 0, 5, 4, 2]]), 'b'), { x: 0, y: 2 })
assert.deepEqual(autoSpot(grid([['a', 0, 0, 4, 2], ['b', 8, 0, 4, 2], ['c', 0, 3, 4, 2]]), 'c'), { x: 4, y: 0 })

console.log('dashboards-check: all assertions passed')
