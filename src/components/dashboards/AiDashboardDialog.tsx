import { useState } from 'react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { AnimatedIcon } from '../ui/AnimatedIcon'
import { FormError } from '../ui/FormError'
import { AiGuideIcon, EditIcon, SyncIcon } from '../ui/icons'
import { DIALOG_OVERLAY, DIALOG_PRIMARY_BUTTON, DIALOG_SHADOW, FIELD_INPUT, FIELD_LABEL } from '../ui/dialogStyles'
import { DashboardView } from './DashboardView'
import { AI_EXAMPLE_PROMPTS, useAiDashboard } from '../../common_logics/useAiDashboard'
import { usePlatform } from '../../lib/platform/usePlatform'
import type { DashboardData, FieldContext } from '../../lib/dashboards/fields'
import type { DashboardConfig } from '../../types/dashboard'

const LOADING_LINES = ['Reading your request…', 'Picking charts…', 'Laying out widgets…', 'Checking the result…', 'Still working, almost there…']
/** Seconds per loading line, spread over the backend's ~95 s deadline. */
const LOADING_LINE_SECONDS = 15

interface AiDashboardDialogProps {
  data: DashboardData | null
  fields: FieldContext | null
  workspaceName: string | undefined
  /** "Modify with AI": the config being changed; the result replaces it only on confirm. */
  currentConfig?: DashboardConfig
  onClose: () => void
  /** Save (new) or Use this (modify). `name` is only asked for a new dashboard. */
  onAccept: (config: DashboardConfig, name: string) => void
  /** Open the result in the editor instead (new dashboards only). */
  onEdit?: (config: DashboardConfig, name: string) => void
}

function nameFromPrompt(prompt: string) {
  const text = prompt.trim().replace(/\s+/g, ' ')
  if (!text) return 'AI dashboard'
  const short = text.length > 48 ? `${text.slice(0, 47).replace(/\s+\S*$/, '')}…` : text
  return short.charAt(0).toUpperCase() + short.slice(1)
}

/**
 * Generate with AI: a prompt, an opt-in note sample, a cancellable wait for the backend's
 * free model (the backend allows up to ~95 s, including one repair retry), then a preview with the user's real data. Nothing is saved until
 * the user accepts. Render it only while it should be open.
 */
export function AiDashboardDialog({ data, fields, workspaceName, currentConfig, onClose, onAccept, onEdit }: AiDashboardDialogProps) {
  const { isMobile } = usePlatform()
  const ai = useAiDashboard({ data, workspaceName, currentConfig })
  const [name, setName] = useState('')
  const modifying = currentConfig !== undefined
  const finalName = name.trim() || nameFromPrompt(ai.prompt)

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={modifying ? 'Modify with AI' : 'Generate with AI'}
      variant={isMobile ? 'full-page' : 'center'}
      size={ai.phase === 'preview' && !isMobile ? 'large' : 'default'}
      overlayClassName={DIALOG_OVERLAY}
      panelClassName={DIALOG_SHADOW}
    >
      <div className={`flex min-h-0 flex-col gap-4 p-1 text-left ${ai.phase === 'preview' && !isMobile ? 'h-full' : ''}`}>
        {ai.phase === 'form' && (
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              ai.generate()
            }}
          >
            <label className="flex flex-col gap-1.5">
              <span className={FIELD_LABEL}>{modifying ? 'What should change?' : 'What do you want to see?'}</span>
              <textarea
                autoFocus
                value={ai.prompt}
                onChange={(e) => ai.setPrompt(e.target.value)}
                maxLength={500}
                rows={3}
                placeholder={modifying ? 'For example: add a chart of checks per week' : 'For example: how many notes I check each week'}
                className={`${FIELD_INPUT} resize-none`}
              />
            </label>
            {!modifying && (
              <div className="flex flex-wrap gap-2">
                {AI_EXAMPLE_PROMPTS.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => ai.setPrompt(example)}
                    className="rounded-card border-2 border-accent-purple/60 bg-accent-purple/10 px-2 py-1 text-xs font-medium text-fg shadow-card hover:bg-accent-purple/25"
                  >
                    {example}
                  </button>
                ))}
              </div>
            )}

            <label className="flex cursor-pointer items-start gap-3 border border-accent-purple/40 bg-accent-purple/10 p-3">
              <input
                type="checkbox"
                checked={ai.shareSample}
                onChange={(e) => ai.setShareSample(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-accent-purple"
              />
              <span className="flex flex-col gap-0.5 text-sm">
                <span className="font-medium text-fg">Share a sample of my notes</span>
                <span className="text-body">
                  Sends up to 30 recent notes' titles and fields so the AI can pick better charts. Descriptions are never
                  sent. Off: only your group names and the list of fields are sent.
                </span>
              </span>
            </label>

            <FormError message={ai.error} />

            <div className="flex justify-end gap-3">
              <Button type="button" variant="secondary" onClick={ai.preview ? ai.backToForm : onClose}>
                {ai.preview ? 'Back' : 'Cancel'}
              </Button>
              <Button type="submit" disabled={ai.prompt.trim() === '' || !data || ai.coolingDown} className={DIALOG_PRIMARY_BUTTON}>
                <span className="flex items-center gap-2">
                  <AnimatedIcon icon={AiGuideIcon} size={16} />
                  Generate
                </span>
              </Button>
            </div>
          </form>
        )}

        {ai.phase === 'loading' && (
          <div className="flex flex-col items-center gap-5 border border-accent-purple/40 bg-accent-purple/10 px-4 py-8 text-center" role="status" aria-live="polite">
            <span className="relative flex h-14 w-14 items-center justify-center border-[3px] border-ink bg-accent-purple text-white shadow-card">
              <span className="absolute inset-0 animate-ping bg-accent-purple/40 motion-reduce:hidden" aria-hidden />
              <span className="relative animate-pulse motion-reduce:animate-none">
                <AnimatedIcon icon={AiGuideIcon} size={28} still />
              </span>
            </span>
            <div className="flex flex-col gap-1">
              <p className="text-base font-semibold text-fg">{LOADING_LINES[Math.min(LOADING_LINES.length - 1, Math.floor(ai.elapsed / LOADING_LINE_SECONDS))]}</p>
              <p className="text-sm text-muted">This can take a minute or more ({ai.elapsed}s).</p>
            </div>
            <div className="h-1.5 w-full max-w-60 overflow-hidden bg-accent-purple/20" aria-hidden>
              <div className="h-full w-1/3 animate-[ai-slide_1.4s_ease-in-out_infinite] bg-accent-purple motion-reduce:animate-none" />
            </div>
            <Button type="button" variant="secondary" onClick={ai.cancel}>
              Cancel
            </Button>
          </div>
        )}

        {ai.phase === 'preview' && ai.preview && (
          <>
            {!modifying && (
              <label className="flex flex-col gap-1.5">
                <span className={FIELD_LABEL}>Name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder={finalName} maxLength={200} className={FIELD_INPUT} />
              </label>
            )}
            {ai.dropped.length > 0 && (
              <p className="text-sm text-muted">
                Left out {ai.dropped.length} widget{ai.dropped.length === 1 ? '' : 's'} that used data this app doesn't have:{' '}
                {ai.dropped.join(', ')}.
              </p>
            )}
            <FormError message={ai.error} />
            <div className="min-h-0 flex-1 overflow-y-auto border border-edge bg-panel p-3">
              <DashboardView config={ai.preview} data={data} fields={fields} />
            </div>
            <div className="flex flex-wrap justify-end gap-3">
              <Button type="button" variant="ghost" onClick={ai.backToForm}>
                Change request
              </Button>
              <Button type="button" variant="secondary" onClick={ai.generate} disabled={ai.coolingDown}>
                <span className="flex items-center gap-2">
                  <AnimatedIcon icon={SyncIcon} size={16} />
                  Regenerate
                </span>
              </Button>
              {onEdit && !modifying && (
                <Button type="button" variant="secondary" onClick={() => onEdit(ai.preview!, finalName)}>
                  <span className="flex items-center gap-2">
                    <AnimatedIcon icon={EditIcon} size={16} />
                    Edit
                  </span>
                </Button>
              )}
              <Button type="button" className={DIALOG_PRIMARY_BUTTON} onClick={() => onAccept(ai.preview!, finalName)}>
                {modifying ? 'Use this' : 'Save dashboard'}
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
