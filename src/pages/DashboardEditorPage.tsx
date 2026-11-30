import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useBlocker, useLocation, useNavigate, useParams } from 'react-router'
import { DASHBOARD_EDITOR_PANEL_KEY, DashboardsShell } from '../components/DashboardsShell'
import { TemplatesToolbar, TOOLBAR_BUTTON } from '../components/TemplatesShell'
import { SettingsPanelHeader } from '../components/TemplateSettingsPanels'
import { CHIP } from '../components/SidebarPanelLayout'
import { DashboardView, WidgetFrame } from '../components/dashboards/DashboardView'
import { WidgetForm } from '../components/dashboards/WidgetForm'
import { WidgetList, WidgetTypePicker } from '../components/dashboards/WidgetList'
import { AiDashboardDialog } from '../components/dashboards/AiDashboardDialog'
import { useWidgetResults } from '../components/dashboards/useWidgetResults'
import { AnimatedIcon } from '../components/ui/AnimatedIcon'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { FormError } from '../components/ui/FormError'
import { Modal } from '../components/ui/Modal'
import { SidePanel } from '../components/ui/SidePanel'
import { SidebarToggle } from '../components/ui/SidebarToggle'
import { Tabs } from '../components/ui/Tabs'
import { DIALOG_OVERLAY, DIALOG_SHADOW } from '../components/ui/dialogStyles'
import { AiGuideIcon, DuplicateIcon, ExportIcon, ImportIcon, PlusIcon, RedoIcon, SaveIcon, UndoIcon } from '../components/ui/icons'
import { useDashboardEditor } from '../common_logics/useDashboardEditor'
import { exportDashboard, importErrorMessage, pickDashboardFile } from '../common_logics/useDashboards'
import { useAiUnavailableReason } from '../common_logics/useAiDashboard'
import {
  addWidget,
  autoPlace,
  changeType,
  duplicateWidget,
  moveWidget,
  patchQuery,
  patchWidget,
  removeWidget,
  resizeWidget,
} from '../lib/dashboards/editConfig'
import { useDashboardData, usesActivity } from '../lib/dashboards/useDashboardData'
import { errorWidgetIndex } from '../lib/dashboards/validate'
import { useFillViewportHeight } from '../lib/layout/useFillViewportHeight'
import { usePlatform } from '../lib/platform/usePlatform'
import { useWorkspace } from '../lib/workspace/useWorkspace'
import { useTransitionReady } from '../lib/motion/pageTransitions'
import type { DashboardConfig } from '../types/dashboard'

type Tab = 'layout' | 'preview' | 'json'

/**
 * Desktop: the live dashboard beside the editor sidebar, both filling the rest of the
 * screen (the same arrangement as the template editor's board + settings).
 */
function PreviewWithPanel({ preview, openRequest, children }: { preview: ReactNode; openRequest: string | null; children: ReactNode }) {
  const [ref, height] = useFillViewportHeight<HTMLDivElement>()
  const fillHeight = height ?? 'calc(100svh - 20rem)'
  return (
    <div className="flex items-start">
      <div ref={ref} style={{ height: fillHeight }} className="min-w-0 flex-1 overflow-y-auto border border-edge bg-panel p-3">
        {preview}
      </div>
      <SidePanel
        side="right"
        storageKey={DASHBOARD_EDITOR_PANEL_KEY}
        label="Widget settings"
        defaultWidth={340}
        minWidth={280}
        maxWidth={560}
        openRequest={openRequest}
        maxHeight={fillHeight}
        panelClassName="flex flex-col gap-4 border border-edge bg-panel p-4 shadow-card"
      >
        {children}
      </SidePanel>
    </div>
  )
}

export default function DashboardEditorPage() {
  const { dashboardId = '' } = useParams<{ dashboardId: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const { isMobile } = usePlatform()
  const { activeWorkspaceId, workspaces } = useWorkspace()
  const workspaceName = workspaces.find((w) => w.id === activeWorkspaceId)?.name
  const initial = (location.state as { name: string; config: DashboardConfig } | null) ?? null
  const editor = useDashboardEditor(dashboardId, activeWorkspaceId, initial)
  const { data, fields } = useDashboardData(activeWorkspaceId, usesActivity(editor.draft))
  const aiUnavailable = useAiUnavailableReason()

  const [tab, setTab] = useState<Tab>('layout')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [pickingType, setPickingType] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  useTransitionReady(editor.status !== 'loading')

  // Leaving with unsaved changes asks first. A ref, so a navigation right after Save
  // (before the re-render) isn't blocked by a stale "dirty".
  const dirtyRef = useRef(false)
  const isDirty = editor.status === 'ready' && editor.dirty
  useEffect(() => {
    dirtyRef.current = isDirty
  }, [isDirty])
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirtyRef.current && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) e.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [])

  const selected = editor.draft.widgets.find((w) => w.id === selectedId) ?? null
  const selectedResults = useWidgetResults(selected ? [selected] : [], data, fields)

  // Which widgets the validation messages are about, for highlighting.
  const invalidIds = new Set(
    editor.validationErrors
      .map(errorWidgetIndex)
      .filter((i): i is number => i !== null)
      .map((i) => editor.draft.widgets[i]?.id)
      .filter(Boolean) as string[],
  )
  const selectedIndex = selected ? editor.draft.widgets.indexOf(selected) : -1
  const selectedErrors = editor.validationErrors.filter((e) => errorWidgetIndex(e) === selectedIndex)

  if (editor.status === 'loading') {
    return (
      <DashboardsShell>
        <p className="text-center text-muted">Loading…</p>
      </DashboardsShell>
    )
  }
  if (editor.status === 'missing') {
    return (
      <DashboardsShell>
        <p className="text-center text-muted">This dashboard no longer exists.</p>
      </DashboardsShell>
    )
  }

  async function handleSave() {
    const id = await editor.save()
    if (id) dirtyRef.current = false
    if (id && dashboardId === 'new') navigate(`/apps/dashboards/${id}/edit`, { replace: true })
  }

  function handleDone() {
    navigate(editor.savedId ? `/apps/dashboards/${editor.savedId}` : '/apps/dashboards')
  }

  function handleAdd(type: Parameters<typeof addWidget>[1]) {
    const { config, id } = addWidget(editor.draft, type)
    editor.replace(config)
    setPickingType(false)
    setSelectedId(id)
  }

  async function handleImport() {
    setFileError(null)
    const parsed = await pickDashboardFile()
    if (parsed === null) return
    if (!parsed.ok) return setFileError(importErrorMessage(parsed.errors))
    editor.replace(parsed.config)
    setSelectedId(null)
  }

  async function handleExport() {
    setFileError(null)
    try {
      await exportDashboard({ name: editor.name || 'Dashboard', config: editor.draft })
    } catch {
      setFileError("Couldn't export this dashboard. Try again.")
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(editor.jsonText)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setFileError("Couldn't copy to the clipboard.")
    }
  }

  const widgetForm = selected && (
    <WidgetForm
      key={selected.id}
      widget={selected}
      config={editor.draft}
      data={data}
      fields={fields}
      heightOnly={isMobile}
      errors={selectedErrors}
      onChange={(patch) => {
        const typed = 'title' in patch ? 'title' : 'text' in patch ? 'text' : undefined
        editor.edit((c) => patchWidget(c, selected.id, patch), typed && `${selected.id}:${typed}`)
      }}
      onQueryChange={(patch) => editor.edit((c) => patchQuery(c, selected.id, patch))}
      onTypeChange={(type) => editor.edit((c) => changeType(c, selected.id, type))}
      onLayoutChange={(change) => editor.edit((c) => resizeWidget(c, selected.id, change))}
      onAutoPlace={() => editor.edit((c) => autoPlace(c, selected.id))}
      onDuplicate={() => {
        const result = duplicateWidget(editor.draft, selected.id)
        editor.replace(result.config)
        setSelectedId(result.id)
      }}
      onDelete={() => {
        editor.edit((c) => removeWidget(c, selected.id))
        setSelectedId(null)
      }}
    />
  )

  const widgetList = (
    <div className="flex flex-col gap-3">
      <WidgetList
        widgets={editor.draft.widgets}
        invalidIds={invalidIds}
        onOpen={setSelectedId}
        onMove={(id, to) => editor.edit((c) => moveWidget(c, id, to))}
      />
      {isMobile ? (
        <button type="button" onClick={() => setPickingType(true)} className={`${CHIP} font-medium text-ink`}>
          <AnimatedIcon icon={PlusIcon} size={20} />
          Add widget
        </button>
      ) : (
        <>
          <h3 className="pt-2 font-display text-sm font-bold text-fg">Add a widget</h3>
          <WidgetTypePicker onPick={handleAdd} />
        </>
      )}
    </div>
  )

  const jsonTab = (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={handleCopy} className={`${TOOLBAR_BUTTON} bg-white hover:bg-slate-50`}>
          <AnimatedIcon icon={DuplicateIcon} size={16} />
          {copied ? 'Copied' : 'Copy JSON'}
        </button>
        <button type="button" onClick={handleImport} className={`${TOOLBAR_BUTTON} bg-white hover:bg-slate-50`}>
          <AnimatedIcon icon={ImportIcon} size={16} />
          Import JSON
        </button>
        <button type="button" onClick={handleExport} className={`${TOOLBAR_BUTTON} bg-white hover:bg-slate-50`}>
          <AnimatedIcon icon={ExportIcon} size={16} />
          Export file
        </button>
      </div>
      <textarea
        value={editor.jsonText}
        onChange={(e) => editor.setJsonText(e.target.value)}
        spellCheck={false}
        aria-label="Dashboard JSON"
        aria-invalid={editor.jsonErrors.length > 0}
        className="min-h-[24rem] w-full resize-y border-2 border-line bg-field p-3 font-mono text-xs text-fg outline-none focus:border-accent-purple"
      />
      {editor.jsonErrors.length > 0 ? (
        <ul className="list-disc rounded-card bg-sticky-coral/15 py-2 pl-7 pr-3 text-sm text-sticky-coral" aria-live="polite">
          {editor.jsonErrors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">Valid. Changes here apply to the dashboard as you type.</p>
      )}
    </div>
  )

  const saveHint = !editor.dirty
    ? 'All changes saved'
    : editor.jsonErrors.length > 0
      ? 'Fix the JSON to save'
      : editor.validationErrors.length > 0
        ? `Fix ${invalidIds.size || 'the'} highlighted widget${invalidIds.size === 1 ? '' : 's'} to save`
        : !editor.name.trim()
          ? 'Give it a name to save'
          : 'Unsaved changes'

  return (
    <DashboardsShell wide>
      <TemplatesToolbar>
        <input
          value={editor.name}
          onChange={(e) => editor.setName(e.target.value)}
          maxLength={200}
          aria-label="Dashboard name"
          placeholder="Dashboard name"
          className="min-w-0 flex-1 basis-40 bg-transparent font-display text-lg font-bold text-fg outline-none"
        />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button type="button" onClick={editor.undo} disabled={!editor.canUndo} aria-label="Undo" className={`${TOOLBAR_BUTTON} bg-white hover:bg-slate-50`}>
            <AnimatedIcon icon={UndoIcon} size={16} />
          </button>
          <button type="button" onClick={editor.redo} disabled={!editor.canRedo} aria-label="Redo" className={`${TOOLBAR_BUTTON} bg-white hover:bg-slate-50`}>
            <AnimatedIcon icon={RedoIcon} size={16} />
          </button>
          <button
            type="button"
            onClick={() => setAiOpen(true)}
            disabled={aiUnavailable !== null}
            title={aiUnavailable ?? undefined}
            className={`${TOOLBAR_BUTTON} bg-white hover:bg-slate-50`}
          >
            <AnimatedIcon icon={AiGuideIcon} size={16} />
            Modify with AI
          </button>
          <button type="button" onClick={handleDone} className={`${TOOLBAR_BUTTON} bg-white hover:bg-slate-50`}>
            Done
          </button>
          <button type="button" onClick={handleSave} disabled={!editor.canSave} className={`${TOOLBAR_BUTTON} bg-sticky-yellow hover:opacity-90`}>
            <AnimatedIcon icon={SaveIcon} size={16} />
            {editor.saving ? 'Saving…' : 'Save'}
          </button>
          {!isMobile && tab === 'layout' && <SidebarToggle storageKey={DASHBOARD_EDITOR_PANEL_KEY} label="widget settings" />}
        </div>
      </TemplatesToolbar>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          options={[
            { label: isMobile ? 'Widgets' : 'Layout', value: 'layout' },
            ...(isMobile ? [{ label: 'Preview', value: 'preview' }] : []),
            { label: 'JSON', value: 'json' },
          ]}
          value={tab}
          onChange={(v) => setTab(v as Tab)}
        />
        <span className="text-sm text-muted" aria-live="polite">
          {saveHint}
        </span>
      </div>

      <FormError message={fileError} />

      {tab === 'json' ? (
        jsonTab
      ) : tab === 'preview' ? (
        <DashboardView config={editor.draft} data={data} fields={fields} />
      ) : isMobile ? (
        <>
          {widgetList}
          <Modal
            isOpen={selected !== null}
            onClose={() => setSelectedId(null)}
            title="Widget"
            variant="full-page"
            overlayClassName={DIALOG_OVERLAY}
            panelClassName={DIALOG_SHADOW}
          >
            {selected && (
              <div className="flex flex-col gap-4 p-1">
                <div className="h-56">
                  <WidgetFrame widget={selected} outcome={selectedResults.get(selected.id)} />
                </div>
                {widgetForm}
              </div>
            )}
          </Modal>
          <Modal
            isOpen={pickingType}
            onClose={() => setPickingType(false)}
            title="Add a widget"
            variant="full-page"
            overlayClassName={DIALOG_OVERLAY}
            panelClassName={DIALOG_SHADOW}
          >
            <div className="p-1">
              <WidgetTypePicker onPick={handleAdd} />
            </div>
          </Modal>
        </>
      ) : (
        <PreviewWithPanel
          openRequest={selectedId}
          preview={<DashboardView config={editor.draft} data={data} fields={fields} selectedId={selectedId} onSelect={setSelectedId} />}
        >
          {selected ? (
            <>
              <SettingsPanelHeader onClose={() => setSelectedId(null)}>Widget</SettingsPanelHeader>
              {widgetForm}
            </>
          ) : (
            <>
              <SettingsPanelHeader>Widgets</SettingsPanelHeader>
              <p className="text-sm text-body">Click a widget to change it. Drag the handles to reorder.</p>
              {widgetList}
            </>
          )}
        </PreviewWithPanel>
      )}

      {aiOpen && (
        <AiDashboardDialog
          data={data}
          fields={fields}
          workspaceName={workspaceName}
          currentConfig={editor.draft}
          onClose={() => setAiOpen(false)}
          onAccept={(config) => {
            editor.replace(config)
            setSelectedId(null)
            setAiOpen(false)
          }}
        />
      )}

      <ConfirmDialog
        isOpen={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
        title="Discard changes?"
        message="This dashboard has changes that aren't saved. Leave and lose them?"
        confirmLabel="Discard"
      />
    </DashboardsShell>
  )
}
