import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { DashboardsShell } from '../components/DashboardsShell'
import { TemplatesToolbar, TOOLBAR_BUTTON } from '../components/TemplatesShell'
import { DANGER_CHIP } from '../components/SidebarPanelLayout'
import { DashboardView } from '../components/dashboards/DashboardView'
import { AnimatedIcon } from '../components/ui/AnimatedIcon'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { Tabs } from '../components/ui/Tabs'
import { Select } from '../components/ui/Select'
import { usePlatform } from '../lib/platform/usePlatform'
import { FormError } from '../components/ui/FormError'
import { DashboardsIcon, EditIcon, ExportIcon, TrashIcon } from '../components/ui/icons'
import { useDashboard } from '../common_logics/useDashboard'
import { exportDashboard } from '../common_logics/useDashboards'
import { useDashboardData, usesActivity } from '../lib/dashboards/useDashboardData'
import { validateDashboardConfig } from '../lib/dashboards/validate'
import { DATE_RANGE_OPTIONS, applyDateRangeToConfig, isTimeBased, type DateRange } from '../lib/dashboards/dateRange'
import { deleteDashboard } from '../lib/db/dashboards'
import { useTransitionReady } from '../lib/motion/pageTransitions'
import type { Dashboard } from '../types/dashboard'

/** A stored config that fails validation: shown, never rendered, so it can't crash the page. */
function InvalidDashboard({ dashboard, errors, onDelete }: { dashboard: Dashboard; errors: string[]; onDelete: () => void }) {
  return (
    <div className="flex flex-col gap-4 border border-edge bg-paper p-4 shadow-card">
      <h2 className="font-display text-base font-bold text-fg">This dashboard can't be displayed</h2>
      <p className="text-sm text-body">
        Its settings don't match what this version of Taskodoro understands. It may have come from a newer version on
        another device, or from a file that was edited by hand. Fix it in the editor's JSON tab, or delete it.
      </p>
      <ul className="list-disc pl-5 text-sm text-muted">
        {errors.map((e) => (
          <li key={e}>{e}</li>
        ))}
      </ul>
      <pre className="max-h-64 overflow-auto border border-edge bg-field p-3 text-xs text-body">
        {JSON.stringify(dashboard.config, null, 2)}
      </pre>
      <div className="flex flex-wrap gap-3">
        <Link to={`/apps/dashboards/${dashboard.id}/edit`} className={`${TOOLBAR_BUTTON} h-auto bg-white px-4 py-2`}>
          <AnimatedIcon icon={EditIcon} size={16} />
          Fix in editor
        </Link>
        <button type="button" onClick={onDelete} className={`${DANGER_CHIP} w-auto`}>
          <AnimatedIcon icon={TrashIcon} size={18} />
          Delete dashboard
        </button>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const { dashboardId } = useParams<{ dashboardId: string }>()
  const navigate = useNavigate()
  const { dashboard, status } = useDashboard(dashboardId)
  const validation = dashboard ? validateDashboardConfig(dashboard.config) : null
  const config = validation?.ok ? validation.config : null
  const { data, fields } = useDashboardData(dashboard?.workspaceId ?? null, usesActivity(config))
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // View-only: never saved, resets when the page is left.
  const [range, setRange] = useState<DateRange>('saved')
  const { isMobile } = usePlatform()
  const shown = useMemo(() => (config ? applyDateRangeToConfig(config, range) : null), [config, range])
  useTransitionReady(status !== 'loading')

  if (status === 'loading') {
    return (
      <DashboardsShell>
        <p className="text-center text-muted">Loading…</p>
      </DashboardsShell>
    )
  }

  if (!dashboard || !validation) {
    return (
      <DashboardsShell>
        <p className="text-center text-muted">This dashboard no longer exists.</p>
        <Link to="/apps/dashboards" className="text-center text-sm font-medium text-fg underline">
          Back to dashboards
        </Link>
      </DashboardsShell>
    )
  }

  const current = dashboard

  async function handleExport() {
    setError(null)
    try {
      await exportDashboard(current)
    } catch {
      setError(`Couldn't export "${current.name}". Try again.`)
    }
  }

  return (
    <DashboardsShell wide>
      <TemplatesToolbar>
        <div className="flex min-w-0 shrink items-center gap-2 text-fg">
          <AnimatedIcon icon={DashboardsIcon} size={20} />
          <h1 className="truncate font-display text-lg font-bold">{dashboard.name}</h1>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {validation.ok && (
            <button type="button" onClick={handleExport} className={`${TOOLBAR_BUTTON} bg-white hover:bg-slate-50`}>
              <AnimatedIcon icon={ExportIcon} size={16} />
              Export
            </button>
          )}
          <Link
            to={`/apps/dashboards/${dashboard.id}/edit`}
            viewTransition
            data-tour="dashboards-edit"
            className={`${TOOLBAR_BUTTON} bg-sticky-yellow hover:opacity-90`}
          >
            <AnimatedIcon icon={EditIcon} size={16} />
            Edit
          </Link>
        </div>
      </TemplatesToolbar>

      {config && config.widgets.some(isTimeBased) && (
        <div className="flex flex-wrap items-center gap-3">
          {/* A phone can't fit five tabs on one line: the native picker instead. */}
          {isMobile ? (
            <Select<DateRange> label="Dates" value={range} onChange={setRange} options={DATE_RANGE_OPTIONS} className="flex-1" />
          ) : (
            <Tabs options={DATE_RANGE_OPTIONS} value={range} onChange={(v) => setRange(v as DateRange)} />
          )}
          {range !== 'saved' && <span className="text-sm text-muted">Applies to charts over time. Not saved.</span>}
        </div>
      )}

      <FormError message={error} />

      {config && shown ? (
        <DashboardView config={shown} data={data} fields={fields} />
      ) : (
        <InvalidDashboard dashboard={dashboard} errors={validation.ok ? [] : validation.errors} onDelete={() => setConfirmingDelete(true)} />
      )}

      <ConfirmDialog
        isOpen={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        onConfirm={() => deleteDashboard(current.id).then(() => navigate('/apps/dashboards'))}
        title="Delete dashboard"
        message={`Delete the "${dashboard.name}" dashboard? Your notes are not affected.`}
      />
    </DashboardsShell>
  )
}
