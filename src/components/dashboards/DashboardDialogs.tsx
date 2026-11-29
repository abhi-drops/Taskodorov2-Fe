import { useState } from 'react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { AnimatedIcon } from '../ui/AnimatedIcon'
import { AiGuideIcon, DashboardsIcon, PlusIcon } from '../ui/icons'
import { DIALOG_OVERLAY, DIALOG_PRIMARY_BUTTON, DIALOG_SHADOW, FIELD_INPUT, FIELD_LABEL } from '../ui/dialogStyles'
import { CHIP } from '../SidebarPanelLayout'
import { BLANK_CONFIG, DASHBOARD_PRESETS, withFreshIds } from '../../lib/dashboards/presets'
import { usePlatform } from '../../lib/platform/usePlatform'
import type { DashboardConfig } from '../../types/dashboard'

interface NewDashboardDialogProps {
  onClose: () => void
  onCreate: (name: string, config: DashboardConfig) => void
  onGenerateWithAi: () => void
  /** Why AI can't be used right now (guest, offline), or null when it can. */
  aiUnavailableReason: string | null
}

type Choice = { kind: 'blank' } | { kind: 'preset'; id: string }

/**
 * "New dashboard": Blank, one of the presets, or Generate with AI (which hands over to
 * `AiDashboardDialog`). Render it only while it should be open (it has no `isOpen` prop).
 */
export function NewDashboardDialog({ onClose, onCreate, onGenerateWithAi, aiUnavailableReason }: NewDashboardDialogProps) {
  const { isMobile } = usePlatform()
  const [choice, setChoice] = useState<Choice>({ kind: 'preset', id: DASHBOARD_PRESETS[0].id })
  const preset = choice.kind === 'preset' ? DASHBOARD_PRESETS.find((p) => p.id === choice.id) : undefined
  const [name, setName] = useState('')
  const finalName = name.trim() || preset?.name || 'Dashboard'

  // Swap CHIP's white for yellow rather than adding a second background class: two
  // same-property utilities have no guaranteed winner.
  const option = (selected: boolean) =>
    `${CHIP.replace('bg-white', selected ? 'bg-sticky-yellow' : 'bg-white hover:bg-slate-50')} w-full flex-col !items-start gap-0.5 text-left`

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="New dashboard"
      variant={isMobile ? 'full-page' : 'center'}
      overlayClassName={DIALOG_OVERLAY}
      panelClassName={DIALOG_SHADOW}
    >
      <form
        className="flex flex-col gap-4 p-1 text-left"
        onSubmit={(e) => {
          e.preventDefault()
          onCreate(finalName, preset ? withFreshIds(preset.config) : BLANK_CONFIG)
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className={FIELD_LABEL}>Name</span>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={preset?.name ?? 'Dashboard name'}
            maxLength={200}
            className={FIELD_INPUT}
          />
        </label>

        <div className="flex flex-col gap-2" role="radiogroup" aria-label="Start from">
          <span className={FIELD_LABEL}>Start from</span>
          {DASHBOARD_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={choice.kind === 'preset' && choice.id === p.id}
              onClick={() => setChoice({ kind: 'preset', id: p.id })}
              className={option(choice.kind === 'preset' && choice.id === p.id)}
            >
              <span className="font-medium text-ink">{p.name}</span>
              <span className="text-xs text-slate-600">{p.description}</span>
            </button>
          ))}
          <button
            type="button"
            role="radio"
            aria-checked={choice.kind === 'blank'}
            onClick={() => setChoice({ kind: 'blank' })}
            className={option(choice.kind === 'blank')}
          >
            <span className="font-medium text-ink">Blank</span>
            <span className="text-xs text-slate-600">Start empty and add widgets yourself.</span>
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={onGenerateWithAi}
            disabled={aiUnavailableReason !== null}
            className={`${CHIP} w-full font-medium text-ink hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50`}
          >
            <AnimatedIcon icon={AiGuideIcon} size={20} />
            Generate with AI…
          </button>
          {aiUnavailableReason && <p className="text-xs text-muted">{aiUnavailableReason}</p>}
        </div>

        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" className={DIALOG_PRIMARY_BUTTON}>
            Create dashboard
          </Button>
        </div>
      </form>
    </Modal>
  )
}

/** Rename a dashboard. Render it only while it should be open. */
export function RenameDashboardDialog({
  initialName,
  onClose,
  onRename,
}: {
  initialName: string
  onClose: () => void
  onRename: (name: string) => void
}) {
  const { isMobile } = usePlatform()
  const [name, setName] = useState(initialName)
  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Rename dashboard"
      variant={isMobile ? 'full-page' : 'center'}
      overlayClassName={DIALOG_OVERLAY}
      panelClassName={DIALOG_SHADOW}
    >
      <form
        className="flex flex-col gap-4 p-1 text-left"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) onRename(name.trim())
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className={FIELD_LABEL}>Name</span>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={200} className={FIELD_INPUT} />
        </label>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!name.trim()} className={DIALOG_PRIMARY_BUTTON}>
            Rename
          </Button>
        </div>
      </form>
    </Modal>
  )
}

/** The first-open empty state: the presets as a gallery, one tap to start from each. */
export function PresetGallery({ onPick }: { onPick: (presetId: string) => void }) {
  const { isMobile } = usePlatform()
  return (
    <div className={`grid gap-3 ${isMobile ? 'grid-cols-1' : 'grid-cols-2'}`} data-tour="dashboards-presets">
      {DASHBOARD_PRESETS.map((p) => (
        <button key={p.id} type="button" onClick={() => onPick(p.id)} className={`${CHIP} items-start text-left hover:bg-slate-50`}>
          <span className="mt-0.5 text-ink">
            <AnimatedIcon icon={DashboardsIcon} size={20} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-medium text-ink">{p.name}</span>
            <span className="text-xs text-slate-600">{p.description}</span>
          </span>
          <span className="mt-0.5 text-ink">
            <AnimatedIcon icon={PlusIcon} size={18} />
          </span>
        </button>
      ))}
    </div>
  )
}
