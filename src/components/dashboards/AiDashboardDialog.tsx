import { useState } from 'react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { AnimatedIcon } from '../ui/AnimatedIcon'
import { AiWorking } from '../AiWorking'
import { aiExampleChipClass } from '../ui/aiStyles'
import { AiResultHeader } from '../AiResultHeader'
import { AiStage } from '../AiStage'
import { FormError } from '../ui/FormError'
import { AiGuideIcon, EditIcon, SyncIcon } from '../ui/icons'
import { DIALOG_OVERLAY, DIALOG_PRIMARY_BUTTON, DIALOG_SHADOW, FIELD_INPUT, FIELD_LABEL } from '../ui/dialogStyles'
import { DashboardView } from './DashboardView'
import { AI_EXAMPLE_PROMPTS, useAiDashboard } from '../../common_logics/useAiDashboard'
import { quotaLabel, useAiQuota } from '../../common_logics/useAiQuota'
import { usePlatform } from '../../lib/platform/usePlatform'
import type { DashboardData, FieldContext } from '../../lib/dashboards/fields'
import type { DashboardConfig } from '../../types/dashboard'

const WORKING_STEPS = [
  { chip: 'Reading', message: 'Reading your request…' },
  { chip: 'Charts', message: 'Picking charts…' },
  { chip: 'Layout', message: 'Laying out widgets…' },
  { chip: 'Checking', message: 'Checking the result…' },
]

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
  const { quota, exhausted } = useAiQuota()
  const quotaText = quotaLabel(quota)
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
            <AiStage state={ai.error ? 'fail' : 'workout'} label={ai.error ? 'Oops' : 'Ready when you are'} />
            <label className="flex flex-col gap-1.5">
              <span className={FIELD_LABEL}>{modifying ? 'What should change?' : 'What do you want to see?'}</span>
              <textarea
                autoFocus
                value={ai.prompt}
                onChange={(e) => ai.setPrompt(e.target.value)}
                maxLength={500}
                rows={ai.prompt === '' ? 3 : 6}
                placeholder={modifying ? 'For example: add a chart of checks per week' : 'For example: how many notes I check each week'}
                className={`${FIELD_INPUT} resize-none`}
              />
            </label>
            {!modifying && ai.prompt === '' && (
              <div className="flex flex-wrap gap-2">
                {AI_EXAMPLE_PROMPTS.map((example, index) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => ai.setPrompt(example)}
                    className={aiExampleChipClass(index)}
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

            {quotaText && <p className="text-sm font-medium text-body">{quotaText}</p>}
            <FormError message={ai.error} />

            <div className="flex justify-end gap-3">
              <Button type="button" variant="secondary" onClick={ai.preview ? ai.backToForm : onClose}>
                {ai.preview ? 'Back' : 'Cancel'}
              </Button>
              <Button type="submit" disabled={ai.prompt.trim() === '' || !data || exhausted || ai.coolingDown} className={DIALOG_PRIMARY_BUTTON}>
                <span className="flex items-center gap-2">
                  <AnimatedIcon icon={AiGuideIcon} size={16} />
                  Generate
                </span>
              </Button>
            </div>
          </form>
        )}

        {ai.phase === 'loading' && <AiWorking steps={WORKING_STEPS} elapsed={ai.elapsed} onCancel={ai.cancel} />}

        {ai.phase === 'preview' && ai.preview && (
          <>
            <AiResultHeader state={ai.error ? 'fail' : 'success'} title={ai.error ? "That didn't work" : undefined}>
              {!modifying && (
                <label className="flex flex-col gap-1">
                  <span className={FIELD_LABEL}>Name</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder={finalName} maxLength={200} className={FIELD_INPUT} />
                </label>
              )}
            </AiResultHeader>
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
              <Button type="button" variant="secondary" onClick={ai.generate} disabled={ai.coolingDown || exhausted}>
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
