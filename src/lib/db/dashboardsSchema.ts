// Kept apart from `dashboards.ts` so `sqlite.ts` can import it without a cycle (same as
// `userStateSchema.ts`).

/**
 * Dashboards (docs/feat-dashboards.md). One row per dashboard, workspace-scoped, synced
 * like templates (`dirty` flag, soft delete). The config is stored as JSON and validated
 * only when displayed, never on write or pull. Dashboards don't log activity events.
 */
export const DASHBOARDS_SQL = `
CREATE TABLE IF NOT EXISTS dashboards (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  position INTEGER NOT NULL,
  config TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  dirty INTEGER NOT NULL DEFAULT 0
);
`
