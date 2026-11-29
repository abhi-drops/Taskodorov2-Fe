import type { Note, CounterPayload, ListPayload } from '../../types/note'
import type { Group } from '../../types/group'
import type { ActivityEvent } from '../db/eventLog'
import type { QuerySource } from '../../types/dashboard'
import { isNoteFullyChecked } from '../notes/noteChecked'

/**
 * The field catalog: the one list the editor, the query engine and the AI request share
 * (docs/feat-dashboards.md, "Field catalog"). Adding a field here is all it takes; the
 * backend only checks field names by pattern. There are no tags, due dates or reminders
 * in the data model, so there are no fields for them.
 */

export type FieldKind = 'category' | 'number' | 'date' | 'boolean' | 'text'
export type FieldValue = string | number | boolean | null

export interface DashboardData {
  notes: Note[]
  groups: Group[]
  events: ActivityEvent[]
}

/** Lookups built once per data load, shared by every widget's query. */
export interface FieldContext {
  /** When the data was loaded: "now" for relative dates and time buckets. */
  now: number
  groupNames: Map<string, string>
  groupStats: Map<string, { noteCount: number; completedCount: number }>
}

export interface FieldDef {
  source: QuerySource
  path: string
  label: string
  kind: FieldKind
  /** Shown as a percentage (0-100). */
  percent?: boolean
  /** The fixed set of values, for category fields that have one. */
  options?: string[]
  get: (row: never, ctx: FieldContext) => FieldValue
}

function def<Row>(field: Omit<FieldDef, 'get'> & { get: (row: Row, ctx: FieldContext) => FieldValue }): FieldDef {
  return field as unknown as FieldDef
}

function listItems(note: Note) {
  return note.type === 'list' ? ((note.payload as ListPayload).items ?? []) : null
}

function counter(note: Note) {
  return note.type === 'counter' ? (note.payload as CounterPayload) : null
}

export const FIELDS: FieldDef[] = [
  // --- notes ---
  def<Note>({ source: 'notes', path: 'title', label: 'Title', kind: 'text', get: (n) => n.title }),
  def<Note>({ source: 'notes', path: 'type', label: 'Type', kind: 'category', options: ['basic', 'counter', 'list'], get: (n) => n.type }),
  def<Note>({
    source: 'notes',
    path: 'priority',
    label: 'Priority',
    kind: 'category',
    options: ['low', 'normal', 'medium', 'high'],
    get: (n) => n.priority,
  }),
  def<Note>({ source: 'notes', path: 'completed', label: 'Checked', kind: 'boolean', get: (n) => isNoteFullyChecked(n) }),
  def<Note>({ source: 'notes', path: 'completedAt', label: 'Checked at', kind: 'date', get: (n) => n.completedAt }),
  def<Note>({ source: 'notes', path: 'createdAt', label: 'Created at', kind: 'date', get: (n) => n.createdAt }),
  def<Note>({ source: 'notes', path: 'updatedAt', label: 'Updated at', kind: 'date', get: (n) => n.updatedAt }),
  def<Note>({ source: 'notes', path: 'group', label: 'Group', kind: 'category', get: (n, ctx) => ctx.groupNames.get(n.groupId) ?? null }),
  def<Note>({ source: 'notes', path: 'payload.value', label: 'Counter value', kind: 'number', get: (n) => counter(n)?.value ?? null }),
  def<Note>({ source: 'notes', path: 'payload.target', label: 'Counter target', kind: 'number', get: (n) => counter(n)?.target ?? null }),
  def<Note>({
    source: 'notes',
    path: 'counter.percentToTarget',
    label: 'Counter % of target',
    kind: 'number',
    percent: true,
    get: (n) => {
      const c = counter(n)
      if (!c || !c.target) return null
      return Math.min(100, Math.max(0, (c.value / c.target) * 100))
    },
  }),
  def<Note>({ source: 'notes', path: 'list.itemCount', label: 'Checklist items', kind: 'number', get: (n) => listItems(n)?.length ?? null }),
  def<Note>({
    source: 'notes',
    path: 'list.doneCount',
    label: 'Checklist items done',
    kind: 'number',
    get: (n) => listItems(n)?.filter((i) => i.completed).length ?? null,
  }),
  def<Note>({
    source: 'notes',
    path: 'list.percentDone',
    label: 'Checklist % done',
    kind: 'number',
    percent: true,
    get: (n) => {
      const items = listItems(n)
      if (!items || items.length === 0) return null
      return (items.filter((i) => i.completed).length / items.length) * 100
    },
  }),
  def<Note>({ source: 'notes', path: 'status.count', label: 'Status updates', kind: 'number', get: (n) => n.statuses.length }),

  // --- groups ---
  def<Group>({ source: 'groups', path: 'name', label: 'Name', kind: 'category', get: (g) => g.name }),
  def<Group>({ source: 'groups', path: 'noteCount', label: 'Notes', kind: 'number', get: (g, ctx) => ctx.groupStats.get(g.id)?.noteCount ?? 0 }),
  def<Group>({
    source: 'groups',
    path: 'completedCount',
    label: 'Checked notes',
    kind: 'number',
    get: (g, ctx) => ctx.groupStats.get(g.id)?.completedCount ?? 0,
  }),
  def<Group>({ source: 'groups', path: 'createdAt', label: 'Created at', kind: 'date', get: (g) => g.createdAt }),

  // --- activity ---
  def<ActivityEvent>({
    source: 'activity',
    path: 'action',
    label: 'Action',
    kind: 'category',
    options: ['created', 'moved', 'deleted', 'field_changed'],
    get: (e) => e.action,
  }),
  def<ActivityEvent>({ source: 'activity', path: 'entityType', label: 'Entity', kind: 'category', options: ['note', 'group'], get: (e) => e.entityType }),
  def<ActivityEvent>({
    source: 'activity',
    path: 'field',
    label: 'Changed field',
    kind: 'category',
    options: ['title', 'color', 'completed', 'counter', 'list', 'status'],
    get: (e) => e.field,
  }),
  def<ActivityEvent>({
    source: 'activity',
    path: 'isCheck',
    label: 'Is a check',
    kind: 'boolean',
    // A note being checked: the log encodes `completed` as '1'/'0' (`trackedNoteFields`).
    get: (e) => e.action === 'field_changed' && e.field === 'completed' && e.newValue === '1',
  }),
  def<ActivityEvent>({ source: 'activity', path: 'createdAt', label: 'Time', kind: 'date', get: (e) => e.createdAt }),
  def<ActivityEvent>({
    source: 'activity',
    path: 'fromGroup',
    label: 'From group',
    kind: 'category',
    get: (e, ctx) => (e.fromGroupId ? (ctx.groupNames.get(e.fromGroupId) ?? null) : null),
  }),
  def<ActivityEvent>({
    source: 'activity',
    path: 'toGroup',
    label: 'To group',
    kind: 'category',
    get: (e, ctx) => (e.toGroupId ? (ctx.groupNames.get(e.toGroupId) ?? null) : null),
  }),
]

export function findField(source: QuerySource, path: string): FieldDef | undefined {
  return FIELDS.find((f) => f.source === source && f.path === path)
}

export function fieldsFor(source: QuerySource): FieldDef[] {
  return FIELDS.filter((f) => f.source === source)
}

/** Fields an aggregate other than count can run on (booleans average to a rate). */
export function metricFields(source: QuerySource): FieldDef[] {
  return FIELDS.filter((f) => f.source === source && (f.kind === 'number' || f.kind === 'boolean'))
}

export function buildFieldContext(data: Pick<DashboardData, 'notes' | 'groups'>, now = Date.now()): FieldContext {
  const groupNames = new Map(data.groups.map((g) => [g.id, g.name]))
  const groupStats = new Map<string, { noteCount: number; completedCount: number }>()
  for (const note of data.notes) {
    const stats = groupStats.get(note.groupId) ?? { noteCount: 0, completedCount: 0 }
    stats.noteCount++
    if (isNoteFullyChecked(note)) stats.completedCount++
    groupStats.set(note.groupId, stats)
  }
  return { now, groupNames, groupStats }
}

export function rowsFor(source: QuerySource, data: DashboardData): unknown[] {
  if (source === 'notes') return data.notes
  if (source === 'groups') return data.groups
  return data.events
}

/** Distinct values of a category field in the loaded data, for the editor's value pickers. */
export function categoryValues(field: FieldDef, data: DashboardData, ctx: FieldContext): string[] {
  if (field.options) return field.options
  const values = new Set<string>()
  for (const row of rowsFor(field.source, data)) {
    const v = field.get(row as never, ctx)
    if (typeof v === 'string' && v !== '') values.add(v)
  }
  return [...values].sort((a, b) => a.localeCompare(b))
}
