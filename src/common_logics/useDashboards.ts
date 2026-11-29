import { useCallback, useEffect, useState } from 'react'
import { createDashboard, deleteDashboard, duplicateDashboard, listDashboards, updateDashboard } from '../lib/db/dashboards'
import { exportTextFile, pickTextFile } from '../lib/platform/fileTransfer'
import { dashboardFileName, parseDashboardFile, serializeDashboard } from '../lib/dashboards/dashboardFile'
import { buildAiGuide } from '../lib/dashboards/aiGuide'
import { useWorkspace } from '../lib/workspace/useWorkspace'
import { useSync } from '../lib/sync/useSync'
import type { Dashboard, DashboardConfig } from '../types/dashboard'

export function exportDashboard(dashboard: Pick<Dashboard, 'name' | 'config'>): Promise<void> {
  return exportTextFile(
    dashboardFileName(dashboard.name),
    serializeDashboard(dashboard.name, dashboard.config),
    `${dashboard.name} dashboard`,
  )
}

/** Picks a dashboard file. `null` if nothing was picked, otherwise the parse result. */
export async function pickDashboardFile() {
  const text = await pickTextFile()
  return text === null ? null : parseDashboardFile(text)
}

export function downloadDashboardAiGuide(): Promise<void> {
  return exportTextFile('taskodoro-dashboard-ai-guide.md', buildAiGuide(), 'Taskodoro dashboard AI guide', 'text/markdown')
}

export function importErrorMessage(errors: string[]): string {
  return `This file isn't a dashboard Taskodoro can show: ${errors.slice(0, 3).join('; ')}`
}

/** The Dashboards list for the active workspace: create, import, export, rename, duplicate, delete. */
export function useDashboards() {
  const { activeWorkspaceId } = useWorkspace()
  const { appliedAt } = useSync()
  const [dashboards, setDashboards] = useState<Dashboard[]>([])
  const [status, setStatus] = useState<'loading' | 'ready'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!activeWorkspaceId) return
    setDashboards(await listDashboards(activeWorkspaceId))
  }, [activeWorkspaceId])

  useEffect(() => {
    if (!activeWorkspaceId) return
    let cancelled = false
    listDashboards(activeWorkspaceId).then((list) => {
      if (cancelled) return
      setDashboards(list)
      setStatus('ready')
    })
    return () => {
      cancelled = true
    }
  }, [activeWorkspaceId, appliedAt])

  async function create(name: string, config: DashboardConfig): Promise<Dashboard | null> {
    if (!activeWorkspaceId) return null
    const created = await createDashboard({ workspaceId: activeWorkspaceId, name, config })
    await refresh()
    return created
  }

  async function handleImport(): Promise<Dashboard | null> {
    setError(null)
    const parsed = await pickDashboardFile()
    if (parsed === null) return null
    if (!parsed.ok) {
      setError(importErrorMessage(parsed.errors))
      return null
    }
    return create(parsed.name ?? 'Imported dashboard', parsed.config)
  }

  async function handleExport(dashboard: Dashboard) {
    setError(null)
    try {
      await exportDashboard(dashboard)
    } catch {
      setError(`Couldn't export "${dashboard.name}". Try again.`)
    }
  }

  async function handleDownloadGuide() {
    setError(null)
    try {
      await downloadDashboardAiGuide()
    } catch {
      setError("Couldn't save the AI guide. Try again.")
    }
  }

  async function handleDuplicate(id: string) {
    await duplicateDashboard(id)
    await refresh()
  }

  async function handleRename(id: string, name: string) {
    await updateDashboard(id, { name })
    await refresh()
  }

  async function confirmDelete() {
    if (!confirmingDeleteId) return
    await deleteDashboard(confirmingDeleteId)
    setConfirmingDeleteId(null)
    await refresh()
  }

  return {
    dashboards,
    status,
    error,
    setError,
    create,
    handleImport,
    handleExport,
    handleDownloadGuide,
    handleDuplicate,
    handleRename,
    deleteTarget: dashboards.find((d) => d.id === confirmingDeleteId) ?? null,
    requestDelete: setConfirmingDeleteId,
    cancelDelete: () => setConfirmingDeleteId(null),
    confirmDelete,
  }
}
