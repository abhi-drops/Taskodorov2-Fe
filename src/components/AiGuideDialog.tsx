import type { ReactNode } from 'react'
import { Modal } from './ui/Modal'
import { AnimatedIcon } from './ui/AnimatedIcon'
import { FormError } from './ui/FormError'
import { ChatGptIcon, ClaudeIcon, ExportIcon, GeminiIcon, ImportIcon } from './ui/icons'
import { DIALOG_OVERLAY, DIALOG_SHADOW } from './ui/dialogStyles'
import { CHIP } from './SidebarPanelLayout'
import { usePlatform } from '../lib/platform/usePlatform'

interface AiGuideDialogProps {
  onClose: () => void
  onDownload: () => void
  onImport: () => void
  /** What the assistant writes: a template (board) or a dashboard. Default template. */
  subject?: 'template' | 'dashboard'
  /** What the last step's button says, e.g. "Import template". */
  importLabel: string
  /** What importing does here, in a sentence. */
  importDescription: ReactNode
  /** Disables the import button while its result is being saved. */
  busy?: boolean
  error: string | null
}

/** The few words that differ between a template and a dashboard guide. */
const COPY = {
  template: { what: 'a board', describe: 'the board you want', example: 'a board for planning a wedding', existing: 'a template' },
  dashboard: {
    what: 'a dashboard',
    describe: 'the charts you want',
    example: 'how many notes I check each week',
    existing: 'a dashboard',
  },
}

/**
 * "Generate with AI": the four steps for having an AI assistant write a template (or a
 * dashboard), with the AI Guide download and the import that finishes the job. Shared by
 * the Templates list (import adds a template), the New workspace dialog (import also
 * creates the workspace) and the Dashboards list. Render it only while it should be open
 * (it has no `isOpen` prop).
 */
export function AiGuideDialog({
  onClose,
  onDownload,
  onImport,
  importLabel,
  importDescription,
  busy = false,
  error,
  subject = 'template',
}: AiGuideDialogProps) {
  const { isMobile } = usePlatform()
  const copy = COPY[subject]
  const step =
    'flex h-6 w-6 shrink-0 items-center justify-center rounded-card border-2 border-ink bg-sticky-yellow font-display text-sm font-bold text-ink'

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Generate with AI"
      variant={isMobile ? 'full-page' : 'center'}
      overlayClassName={DIALOG_OVERLAY}
      panelClassName={DIALOG_SHADOW}
    >
      {/* p-1: room for the chips' offset shadows inside Modal's scroll box. */}
      <div className="flex flex-col gap-5 p-1 text-left">
        <div className="flex items-center gap-3 text-fg">
          <AnimatedIcon icon={ChatGptIcon} size={24} still />
          <AnimatedIcon icon={ClaudeIcon} size={24} still />
          <AnimatedIcon icon={GeminiIcon} size={24} still />
          <span className="text-sm text-body">ChatGPT, Claude, Gemini or any other AI assistant</span>
        </div>

        <ol className="flex flex-col gap-4">
          <li className="flex gap-3">
            <span className={step}>1</span>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <p className="text-sm text-fg">
                Download the AI Guide. It teaches an assistant how to write {copy.what} for Taskodoro.
              </p>
              <button type="button" onClick={onDownload} className={`${CHIP} font-medium text-ink hover:bg-slate-50`}>
                <AnimatedIcon icon={ExportIcon} size={20} />
                Download AI Guide
              </button>
            </div>
          </li>
          <li className="flex gap-3">
            <span className={step}>2</span>
            <p className="min-w-0 flex-1 text-sm text-fg">
              Give the guide to your assistant (attach the file or paste its text) and describe {copy.describe}, for
              example "{copy.example}". To change {copy.existing} you already have, export it and give the assistant that
              file too.
            </p>
          </li>
          <li className="flex gap-3">
            <span className={step}>3</span>
            <p className="min-w-0 flex-1 text-sm text-fg">
              Answer its questions, then download the file it gives you (its name ends in{' '}
              <span className="font-bold">.json</span>).
            </p>
          </li>
          <li className="flex gap-3">
            <span className={step}>4</span>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <p className="text-sm text-fg">{importDescription}</p>
              <button
                type="button"
                onClick={onImport}
                disabled={busy}
                className={`${CHIP} bg-sticky-yellow font-medium text-ink hover:opacity-90 disabled:opacity-50`}
              >
                <AnimatedIcon icon={ImportIcon} size={20} />
                {importLabel}
              </button>
            </div>
          </li>
        </ol>

        <FormError message={error} />
      </div>
    </Modal>
  )
}
