import { FIELDS, buildFieldContext, findField, type DashboardData } from './fields'
import { validateDashboardConfig } from './validate'
import { newWidgetId } from './presets'
import type { AiDashboardRequest } from '../api/dashboards'
import type { DashboardConfig } from '../../types/dashboard'

const SAMPLE_ROWS = 8
const SAMPLE_TITLE_CHARS = 40

function count(values: (string | number | boolean | null)[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const v of values) if (v !== null) out[String(v)] = (out[String(v)] ?? 0) + 1
  return out
}

function range(times: number[]): [string, string] | undefined {
  if (times.length === 0) return undefined
  const day = (t: number) => new Date(t).toISOString().slice(0, 10)
  return [day(Math.min(...times)), day(Math.max(...times))]
}

/**
 * Counts only, no note text: notes per group, per type and per priority, how many are
 * checked, and the date ranges. This tells the model what the data looks like (which
 * groups are big, how far back it goes) far more cheaply than raw rows, and it is sent
 * without the sample opt-in because no title or description is in it.
 */
export function buildAiStats(data: DashboardData): Record<string, unknown> {
  const ctx = buildFieldContext(data)
  const get = (path: string) => findField('notes', path)
  const field = (path: string) => data.notes.map((n) => get(path)!.get(n as never, ctx))
  const dates = (path: string) => field(path).filter((v): v is number => typeof v === 'number')
  return {
    today: new Date().toISOString().slice(0, 10),
    notes: {
      total: data.notes.length,
      byGroup: count(field('group')),
      byType: count(field('type')),
      byPriority: count(field('priority')),
      checked: field('completed').filter(Boolean).length,
      createdRange: range(dates('createdAt')),
      checkedRange: range(dates('completedAt')),
    },
    activity: {
      total: data.events.length,
      range: range(data.events.map((e) => e.createdAt)),
    },
  }
}

/**
 * The body of an AI dashboard request: the prompt, the workspace name, the schema
 * (group names + the field catalog) and the counts-only stats. Note content only goes
 * along when the user has opted in to sharing a sample — then up to 8 recent notes,
 * catalog fields only, titles cut to 40 characters, descriptions never.
 */
export function buildAiRequest(input: {
  prompt: string
  workspaceName: string | undefined
  data: DashboardData
  shareSample: boolean
  currentConfig?: DashboardConfig
}): AiDashboardRequest {
  const { data } = input
  const request: AiDashboardRequest = {
    prompt: input.prompt.trim().slice(0, 500),
    workspaceName: input.workspaceName,
    schema: {
      groups: data.groups.map((g) => g.name).slice(0, 50),
      fields: FIELDS.map((f) => ({ source: f.source, field: f.path, kind: f.kind, label: f.label, ...(f.options ? { options: f.options } : {}) })),
    },
    stats: buildAiStats(data),
  }
  if (input.currentConfig) request.currentConfig = input.currentConfig
  if (input.shareSample) {
    const ctx = buildFieldContext(data)
    request.sample = [...data.notes]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, SAMPLE_ROWS)
      .map((note) => {
        const row: Record<string, unknown> = {}
        for (const field of FIELDS.filter((f) => f.source === 'notes')) {
          const value = field.get(note as never, ctx)
          if (value === null) continue
          row[field.path] = typeof value === 'string' && field.path === 'title' ? value.slice(0, SAMPLE_TITLE_CHARS) : value
        }
        return row
      })
  }
  return request
}

export type CheckedAiConfig = { ok: true; config: DashboardConfig; dropped: string[] } | { ok: false; errors: string[] }

/**
 * Re-validates an AI response (even though the server already did), then a cheap
 * semantic pass: drops widgets that use a field this app doesn't have, and gives any
 * duplicate ids fresh ones.
 */
export function checkAiConfig(raw: unknown): CheckedAiConfig {
  const result = validateDashboardConfig(raw)
  if (!result.ok) return result
  const dropped: string[] = []
  const seen = new Set<string>()
  const widgets = result.config.widgets.filter((w) => {
    const q = w.query
    if (!q) return true
    const fields = [...(q.filters ?? []).map((f) => f.field), ...(q.metric?.field ? [q.metric.field] : [])]
    const unknown = fields.find((f) => !findField(q.source, f))
    if (unknown) dropped.push(w.title || w.type)
    return !unknown
  }).map((w) => {
    const id = seen.has(w.id) ? newWidgetId() : w.id
    seen.add(id)
    return { ...w, id }
  })
  return { ok: true, config: { ...result.config, widgets }, dropped }
}
