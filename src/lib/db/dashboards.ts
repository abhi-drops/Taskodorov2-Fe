import type { SQLiteDBConnection } from '@capacitor-community/sqlite'
import { withDb } from './sqlite'
import { notifyLocalChange } from './localChange'
import type { Dashboard, DashboardConfig } from '../../types/dashboard'

interface DashboardRow {
  id: string
  workspace_id: string
  name: string
  position: number
  config: string
  created_at: number
  updated_at: number
  deleted_at: number | null
}

function parseConfig(json: string): DashboardConfig {
  try {
    return JSON.parse(json) as DashboardConfig
  } catch {
    // Not even JSON: fails validation, so the page shows "can't be displayed".
    return {} as DashboardConfig
  }
}

function rowToDashboard(row: DashboardRow): Dashboard {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    position: row.position,
    config: parseConfig(row.config),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  }
}

export function listDashboards(workspaceId: string): Promise<Dashboard[]> {
  return withDb(async (db) => {
    const result = await db.query(
      'SELECT * FROM dashboards WHERE workspace_id = ? AND deleted_at IS NULL ORDER BY position ASC, created_at ASC',
      [workspaceId],
    )
    return ((result.values ?? []) as DashboardRow[]).map(rowToDashboard)
  })
}

export function getDashboardById(id: string): Promise<Dashboard | null> {
  return withDb(async (db) => {
    const result = await db.query('SELECT * FROM dashboards WHERE id = ? AND deleted_at IS NULL', [id])
    const row = (result.values ?? [])[0] as DashboardRow | undefined
    return row ? rowToDashboard(row) : null
  })
}

/** "Name", then "Name (2)", "Name (3)"... within the workspace. */
async function uniqueName(db: SQLiteDBConnection, workspaceId: string, name: string): Promise<string> {
  const { values } = await db.query('SELECT name FROM dashboards WHERE workspace_id = ? AND deleted_at IS NULL', [
    workspaceId,
  ])
  const taken = new Set(((values ?? []) as { name: string }[]).map((row) => row.name))
  if (!taken.has(name)) return name
  let n = 2
  while (taken.has(`${name} (${n})`)) n++
  return `${name} (${n})`
}

async function insertDashboard(
  db: SQLiteDBConnection,
  workspaceId: string,
  name: string,
  config: DashboardConfig,
): Promise<Dashboard> {
  const { values } = await db.query(
    'SELECT MAX(position) as max FROM dashboards WHERE workspace_id = ? AND deleted_at IS NULL',
    [workspaceId],
  )
  const max = (values?.[0] as { max: number | null } | undefined)?.max
  const position = max == null ? 0 : max + 1

  const id = crypto.randomUUID()
  const now = Date.now()
  const finalName = await uniqueName(db, workspaceId, name)
  await db.run(
    'INSERT INTO dashboards (id, workspace_id, name, position, config, created_at, updated_at, deleted_at, dirty) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 1)',
    [id, workspaceId, finalName, position, JSON.stringify(config), now, now],
  )
  notifyLocalChange()
  return { id, workspaceId, name: finalName, position, config, createdAt: now, updatedAt: now, deletedAt: null }
}

export function createDashboard(input: { workspaceId: string; name: string; config: DashboardConfig }): Promise<Dashboard> {
  return withDb((db) => insertDashboard(db, input.workspaceId, input.name, input.config))
}

export function duplicateDashboard(id: string): Promise<Dashboard | null> {
  return withDb(async (db) => {
    const result = await db.query('SELECT * FROM dashboards WHERE id = ? AND deleted_at IS NULL', [id])
    const row = (result.values ?? [])[0] as DashboardRow | undefined
    if (!row) return null
    return insertDashboard(db, row.workspace_id, row.name, parseConfig(row.config))
  })
}

export function updateDashboard(id: string, patch: { name?: string; config?: DashboardConfig }): Promise<void> {
  return withDb(async (db) => {
    const sets: string[] = []
    const params: (string | number)[] = []
    if (patch.name !== undefined) {
      sets.push('name = ?')
      params.push(patch.name)
    }
    if (patch.config !== undefined) {
      sets.push('config = ?')
      params.push(JSON.stringify(patch.config))
    }
    if (sets.length === 0) return
    sets.push('updated_at = ?', 'dirty = 1')
    params.push(Date.now(), id)
    await db.run(`UPDATE dashboards SET ${sets.join(', ')} WHERE id = ?`, params)
    notifyLocalChange()
  })
}

export function deleteDashboard(id: string): Promise<void> {
  return withDb(async (db) => {
    const now = Date.now()
    await db.run('UPDATE dashboards SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE id = ?', [now, now, id])
    notifyLocalChange()
  })
}

export function reorderDashboards(updates: { id: string; position: number }[]): Promise<void> {
  return withDb(async (db) => {
    const now = Date.now()
    for (const { id, position } of updates) {
      await db.run('UPDATE dashboards SET position = ?, updated_at = ?, dirty = 1 WHERE id = ?', [position, now, id])
    }
    notifyLocalChange()
  })
}

/** Part of `deleteWorkspace`'s cascade: the backend doesn't cascade this on its own. */
export async function softDeleteDashboardsForWorkspace(db: SQLiteDBConnection, workspaceId: string, now: number) {
  await db.run(
    'UPDATE dashboards SET deleted_at = ?, updated_at = ?, dirty = 1 WHERE workspace_id = ? AND deleted_at IS NULL',
    [now, now, workspaceId],
  )
}

// --- Sync (Phase 3) ---

export async function collectDirtyDashboards(db: SQLiteDBConnection, limit: number): Promise<Dashboard[]> {
  const result = await db.query('SELECT * FROM dashboards WHERE dirty = 1 ORDER BY updated_at ASC LIMIT ?', [limit])
  return ((result.values ?? []) as DashboardRow[]).map(rowToDashboard)
}

/** Writes a server row by its own id, verbatim (config included: validated on display). */
export async function upsertDashboardFromServer(db: SQLiteDBConnection, row: Dashboard): Promise<void> {
  await db.run(
    `INSERT INTO dashboards (id, workspace_id, name, position, config, created_at, updated_at, deleted_at, dirty)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
     ON CONFLICT(id) DO UPDATE SET
       workspace_id = excluded.workspace_id,
       name = excluded.name,
       position = excluded.position,
       config = excluded.config,
       created_at = excluded.created_at,
       updated_at = excluded.updated_at,
       deleted_at = excluded.deleted_at,
       dirty = 0`,
    [
      row.id,
      row.workspaceId,
      row.name,
      row.position,
      JSON.stringify(row.config ?? {}),
      row.createdAt,
      row.updatedAt,
      row.deletedAt,
    ],
  )
}

export async function clearDashboardDirty(
  db: SQLiteDBConnection,
  pushed: { id: string; updatedAt: number }[],
): Promise<void> {
  for (const { id, updatedAt } of pushed) {
    await db.run('UPDATE dashboards SET dirty = 0 WHERE id = ? AND updated_at = ?', [id, updatedAt])
  }
}
