import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { DashboardsShell } from '../components/DashboardsShell'
import { TemplatesToolbar, TOOLBAR_BUTTON } from '../components/TemplatesShell'
import { CHIP } from '../components/SidebarPanelLayout'
import { AiGuideDialog } from '../components/AiGuideDialog'
import { AiDashboardDialog } from '../components/dashboards/AiDashboardDialog'
import { NewDashboardDialog, PresetGallery, RenameDashboardDialog } from '../components/dashboards/DashboardDialogs'
import { PresetThumb } from '../components/dashboards/PresetThumb'
import { AnimatedIcon } from '../components/ui/AnimatedIcon'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { FormError } from '../components/ui/FormError'
import { AiGuideIcon, CloseIcon, DashboardsIcon, DuplicateIcon, EditIcon, ExportIcon, ImportIcon, PlusIcon } from '../components/ui/icons'
import { useDashboards } from '../common_logics/useDashboards'
import { useAiUnavailableReason } from '../common_logics/useAiDashboard'
import { useExternalAiGuides } from '../common_logics/useExternalAiGuides'
import { useDashboardData } from '../lib/dashboards/useDashboardData'
import { DASHBOARD_PRESETS, withFreshIds } from '../lib/dashboards/presets'
import { validateDashboardConfig } from '../lib/dashboards/validate'
import { useWorkspace } from '../lib/workspace/useWorkspace'
import { usePlatform } from '../lib/platform/usePlatform'
import { useTransitionReady } from '../lib/motion/pageTransitions'
import type { Dashboard, DashboardConfig } from '../types/dashboard'

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

function DashboardRow({
  dashboard,
  onRename,
  onExport,
  onDuplicate,
  onDelete,
}: {
  dashboard: Dashboard
  onRename: () => void
  onExport: () => void
  onDuplicate: () => void
  onDelete: () => void
}) {
  const action = 'shrink-0 text-ink hover:opacity-70'
  const valid = validateDashboardConfig(dashboard.config)
  return (
    <div className={CHIP}>
      <Link to={`/apps/dashboards/${dashboard.id}`} viewTransition className="flex min-w-0 flex-1 items-center gap-3">
        <PresetThumb config={valid.ok ? valid.config : undefined} className="h-10 w-16 shrink-0" />
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-medium text-ink">{dashboard.name}</span>
          <span className="truncate text-xs text-slate-600">
            {valid.ok ? plural(valid.config.widgets.length, 'widget') : "Can't be displayed"}
          </span>
        </span>
      </Link>
      <button type="button" onClick={onRename} aria-label={`Rename ${dashboard.name}`} className={action}>
        <AnimatedIcon icon={EditIcon} size={18} />
      </button>
      <button type="button" onClick={onExport} aria-label={`Export ${dashboard.name}`} className={action}>
        <AnimatedIcon icon={ExportIcon} size={18} />
      </button>
      <button type="button" onClick={onDuplicate} aria-label={`Duplicate ${dashboard.name}`} className={action}>
        <AnimatedIcon icon={DuplicateIcon} size={18} />
      </button>
      <button type="button" onClick={onDelete} aria-label={`Delete ${dashboard.name}`} className={action}>
        <AnimatedIcon icon={CloseIcon} size={18} />
      </button>
    </div>
  )
}

type OpenDialog = 'new' | 'ai' | 'guide' | { rename: Dashboard } | null

export default function DashboardsPage() {
  const navigate = useNavigate()
  const { isMobile } = usePlatform()
  const { activeWorkspaceId, workspaces } = useWorkspace()
  const workspaceName = workspaces.find((w) => w.id === activeWorkspaceId)?.name
  const list = useDashboards()
  const aiUnavailable = useAiUnavailableReason()
  const [guidesEnabled] = useExternalAiGuides()
  const [open, setOpen] = useState<OpenDialog>(null)
  // Only the AI dialog's preview needs the data; notes + groups are cheap to load.
  const { data, fields } = useDashboardData(activeWorkspaceId, open === 'ai')
  useTransitionReady(list.status === 'ready')

  // Phone: roomier buttons that share the row's width.
  const toolbarButton = isMobile ? TOOLBAR_BUTTON.replace('h-7', 'h-10 flex-1 justify-center') : TOOLBAR_BUTTON

  async function createAndOpen(name: string, config: DashboardConfig) {
    setOpen(null)
    const created = await list.create(name, config)
    if (created) navigate(`/apps/dashboards/${created.id}`)
  }

  function startFromPreset(presetId: string) {
    const preset = DASHBOARD_PRESETS.find((p) => p.id === presetId)
    if (preset) createAndOpen(preset.name, withFreshIds(preset.config))
  }

  return (
    <DashboardsShell>
      <TemplatesToolbar>
        <div className="flex shrink-0 items-center gap-2 text-fg">
          <AnimatedIcon icon={DashboardsIcon} size={20} />
          <h1 className="font-display text-lg font-bold">Dashboards</h1>
        </div>
        <div className={isMobile ? 'flex w-full items-center gap-2' : 'ml-auto flex flex-wrap items-center gap-2'}>
          {guidesEnabled && (
            <button type="button" onClick={() => setOpen('guide')} className={`${toolbarButton} bg-white hover:bg-slate-50`}>
              <AnimatedIcon icon={AiGuideIcon} size={16} />
              AI Guide
            </button>
          )}
          <button type="button" onClick={list.handleImport} className={`${toolbarButton} bg-white hover:bg-slate-50`}>
            <AnimatedIcon icon={ImportIcon} size={16} />
            Import
          </button>
          <button
            type="button"
            data-tour="dashboards-new"
            onClick={() => setOpen('new')}
            className={`${toolbarButton} bg-sticky-yellow hover:opacity-90`}
          >
            <AnimatedIcon icon={PlusIcon} size={16} />
            New dashboard
          </button>
        </div>
      </TemplatesToolbar>

      <p className={`text-body ${isMobile ? 'text-sm' : ''}`}>
        {isMobile
          ? `Charts and numbers from ${workspaceName ? `“${workspaceName}”` : 'this workspace'}, worked out on this device.`
          : `Charts and numbers built from this workspace's notes, groups and history${workspaceName ? ` (${workspaceName})` : ''}. Everything is worked out on this device.`}
      </p>

      <FormError message={open === 'guide' ? null : list.error} />

      {list.status === 'loading' ? (
        <p className="text-center text-muted">Loading…</p>
      ) : list.dashboards.length === 0 ? (
        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-body">Start from a preset</h2>
          <PresetGallery onPick={startFromPreset} onGenerateWithAi={() => setOpen('ai')} aiUnavailableReason={aiUnavailable} />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {list.dashboards.map((dashboard) => (
            <DashboardRow
              key={dashboard.id}
              dashboard={dashboard}
              onRename={() => setOpen({ rename: dashboard })}
              onExport={() => list.handleExport(dashboard)}
              onDuplicate={() => list.handleDuplicate(dashboard.id)}
              onDelete={() => list.requestDelete(dashboard.id)}
            />
          ))}
        </div>
      )}

      {open === 'new' && (
        <NewDashboardDialog
          onClose={() => setOpen(null)}
          onCreate={createAndOpen}
          onGenerateWithAi={() => setOpen('ai')}
          aiUnavailableReason={aiUnavailable}
        />
      )}

      {open === 'ai' && (
        <AiDashboardDialog
          data={data}
          fields={fields}
          workspaceName={workspaceName}
          onClose={() => setOpen(null)}
          onAccept={(config, name) => createAndOpen(name, config)}
          onEdit={(config, name) => navigate('/apps/dashboards/new/edit', { state: { name, config } })}
        />
      )}

      {open === 'guide' && (
        <AiGuideDialog
          onClose={() => setOpen(null)}
          onDownload={list.handleDownloadGuide}
          onImport={async () => {
            if (await list.handleImport()) setOpen(null)
          }}
          subject="dashboard"
          importLabel="Import dashboard"
          importDescription="Import that file. It is saved as a new dashboard in this workspace."
          error={list.error}
        />
      )}

      {open !== null && typeof open === 'object' && (
        <RenameDashboardDialog
          initialName={open.rename.name}
          onClose={() => setOpen(null)}
          onRename={(name) => {
            list.handleRename(open.rename.id, name)
            setOpen(null)
          }}
        />
      )}

      <ConfirmDialog
        isOpen={list.deleteTarget !== null}
        onClose={list.cancelDelete}
        onConfirm={list.confirmDelete}
        title="Delete dashboard"
        message={`Delete the "${list.deleteTarget?.name}" dashboard? Your notes are not affected.`}
      />
    </DashboardsShell>
  )
}
