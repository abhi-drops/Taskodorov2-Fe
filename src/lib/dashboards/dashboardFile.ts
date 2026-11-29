import { validateDashboardConfig } from './validate'
import type { DashboardConfig } from '../../types/dashboard'

/**
 * The dashboard file (Export / Import JSON): `{ "taskodoroDashboard": 1, "name", "config" }`.
 * Import also accepts a bare config, which is what an AI assistant usually hands back.
 */
const FILE_MARKER = 'taskodoroDashboard'

export function serializeDashboard(name: string, config: DashboardConfig): string {
  return JSON.stringify({ [FILE_MARKER]: 1, name, config }, null, 2)
}

export function dashboardFileName(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'dashboard'
  return `${slug}.dashboard.json`
}

export type ParsedDashboardFile = { ok: true; name: string | null; config: DashboardConfig } | { ok: false; errors: string[] }

export function parseDashboardFile(text: string): ParsedDashboardFile {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, errors: ['The file is not valid JSON.'] }
  }
  const wrapped = typeof raw === 'object' && raw !== null && FILE_MARKER in raw
  const body = raw as { name?: unknown; config?: unknown }
  const result = validateDashboardConfig(wrapped ? body.config : raw)
  if (!result.ok) return result
  const name = wrapped && typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 200) : null
  return { ok: true, name, config: result.config }
}
