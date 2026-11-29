import { FIELDS, buildFieldContext, findField, type DashboardData } from './fields'
import { validateDashboardConfig } from './validate'
import { newWidgetId } from './presets'
import type { AiDashboardRequest } from '../api/dashboards'
import type { DashboardConfig } from '../../types/dashboard'

const SAMPLE_ROWS = 30
const SAMPLE_TITLE_CHARS = 60

/**
 * The body of an AI dashboard request: the prompt, the workspace name and the schema
 * (group names + the field catalog). Note content only goes along when the user has
 * opted in to sharing a sample — then up to 30 recent notes, catalog fields only, titles
 * cut to 60 characters, descriptions never.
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
