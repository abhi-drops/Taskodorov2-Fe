import { useState } from 'react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { AnimatedIcon } from '../ui/AnimatedIcon'
import { PlusIcon } from '../ui/icons'
import { DIALOG_OVERLAY, DIALOG_PRIMARY_BUTTON, DIALOG_SHADOW, FIELD_INPUT, FIELD_LABEL } from '../ui/dialogStyles'
import { AiGenerateTile } from '../AiGenerateTile'
import { PresetThumb } from './PresetThumb'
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
 * "New dashboard": a name, then a grid of starting points: each preset with a picture of
 * its layout, Blank, and Generate with AI (which hands over to `AiDashboardDialog`). The
 * grid scrolls and the buttons stay put, like "New workspace". Render it only while it
 * should be open (it has no `isOpen` prop).
 */
export function NewDashboardDialog({ onClose, onCreate, onGenerateWithAi, aiUnavailableReason }: NewDashboardDialogProps) {
  const { isMobile } = usePlatform()
  const [choice, setChoice] = useState<Choice>({ kind: 'preset', id: DASHBOARD_PRESETS[0].id })
  const preset = choice.kind === 'preset' ? DASHBOARD_PRESETS.find((p) => p.id === choice.id) : undefined
  const [name, setName] = useState('')
  const finalName = name.trim() || preset?.name || 'Dashboard'

  const tile = (selected: boolean) =>
    `flex min-w-0 flex-col rounded-card border-[3px] border-ink text-left shadow-card transition-colors ${
      isMobile ? 'gap-1.5 p-1.5' : 'gap-3 p-3'
    } ${selected ? 'bg-sticky-yellow' : 'bg-white hover:bg-slate-50'}`
  const thumbHeight = isMobile ? 'h-14' : 'h-24'

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="New dashboard"
      variant={isMobile ? 'full-page' : 'center'}
      size={isMobile ? 'default' : 'large'}
      overlayClassName={DIALOG_OVERLAY}
      panelClassName={DIALOG_SHADOW}
    >
      {/* p-1: room for the tiles' offset shadows inside Modal's scroll box. On desktop the
          form fills the large panel: the grid scrolls, the buttons stay put. */}
      <form
        className={`flex flex-col gap-4 p-1 text-left ${isMobile ? '' : 'h-full'}`}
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

        <div className={`flex flex-col gap-1.5 ${isMobile ? '' : '-m-1 min-h-0 flex-1 overflow-y-auto p-1'}`}>
          <span id="new-dashboard-start" className={FIELD_LABEL}>
            Start from
          </span>
          <div role="radiogroup" aria-labelledby="new-dashboard-start" className={`grid ${isMobile ? 'grid-cols-2 gap-2' : 'grid-cols-3 gap-4'}`}>
            {/* Not a starting point: hands over to the AI prompt. It leads the grid. */}
            <AiGenerateTile onClick={onGenerateWithAi} isMobile={isMobile} disabled={aiUnavailableReason !== null} />
            {DASHBOARD_PRESETS.map((p) => {
              const selected = choice.kind === 'preset' && choice.id === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setChoice({ kind: 'preset', id: p.id })}
                  className={tile(selected)}
                >
                  <PresetThumb config={p.config} className={thumbHeight} />
                  <span className="flex flex-col gap-0.5">
                    <span className={`text-ink ${isMobile ? 'text-xs' : 'text-base'} ${selected ? 'font-bold' : 'font-medium'}`}>{p.name}</span>
                    {!isMobile && <span className="line-clamp-2 text-xs text-slate-600">{p.description}</span>}
                  </span>
                </button>
              )
            })}
            <button
              type="button"
              role="radio"
              aria-checked={choice.kind === 'blank'}
              onClick={() => setChoice({ kind: 'blank' })}
              className={tile(choice.kind === 'blank')}
            >
              <span className={`flex items-center justify-center border border-dashed border-ink/50 bg-panel text-ink ${thumbHeight}`}>
                <AnimatedIcon icon={PlusIcon} size={isMobile ? 18 : 28} />
              </span>
              <span className="flex flex-col gap-0.5">
                <span className={`text-ink ${isMobile ? 'text-xs' : 'text-base'} ${choice.kind === 'blank' ? 'font-bold' : 'font-medium'}`}>Blank</span>
                {!isMobile && <span className="line-clamp-2 text-xs text-slate-600">Start empty and add widgets yourself.</span>}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {/* Why the AI tile is dimmed, kept out of the scrolling grid so it is always seen. */}
          <p className="min-w-0 flex-1 basis-48 text-xs text-muted">{aiUnavailableReason}</p>
          <div className="ml-auto flex gap-3">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" className={DIALOG_PRIMARY_BUTTON}>
              Create dashboard
            </Button>
          </div>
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

/**
 * The first-open empty state: the presets as a grid of tiles (the same look as the New
 * dashboard dialog), one tap to start from each, plus the AI tile.
 */
export function PresetGallery({
  onPick,
  onGenerateWithAi,
  aiUnavailableReason,
}: {
  onPick: (presetId: string) => void
  onGenerateWithAi: () => void
  /** Why AI can't be used right now (guest, offline), or null when it can. */
  aiUnavailableReason: string | null
}) {
  const { isMobile } = usePlatform()
  return (
    <div className="flex flex-col gap-2">
      <div className={`grid ${isMobile ? 'grid-cols-2 gap-2' : 'grid-cols-3 gap-4'}`} data-tour="dashboards-presets">
        <AiGenerateTile
          onClick={onGenerateWithAi}
          isMobile={isMobile}
          disabled={aiUnavailableReason !== null}
          // Five tiles in two columns would leave a hole; the AI tile takes a full row.
          className={isMobile ? 'col-span-2' : ''}
        />
        {DASHBOARD_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onPick(p.id)}
            className={`flex min-w-0 flex-col rounded-card border-[3px] border-ink bg-white text-left shadow-card transition-colors hover:bg-slate-50 ${
              isMobile ? 'gap-1.5 p-1.5' : 'gap-3 p-3'
            }`}
          >
            <PresetThumb config={p.config} className={isMobile ? 'h-14' : 'h-24'} />
            <span className="flex flex-col gap-0.5">
              <span className={`font-medium text-ink ${isMobile ? 'text-sm' : 'text-base'}`}>{p.name}</span>
              {!isMobile && <span className="line-clamp-2 text-xs text-slate-600">{p.description}</span>}
            </span>
          </button>
        ))}
      </div>
      {aiUnavailableReason && <p className="text-xs text-muted">{aiUnavailableReason}</p>}
    </div>
  )
}
