import { useState } from 'react'
import { Modal } from './ui/Modal'
import { Button } from './ui/Button'
import { AnimatedIcon } from './ui/AnimatedIcon'
import { AiWorking } from './AiWorking'
import { aiExampleChipClass } from './ui/aiStyles'
import { AiStage } from './AiStage'
import { FormError } from './ui/FormError'
import { AiGuideIcon, SyncIcon } from './ui/icons'
import { DIALOG_OVERLAY, DIALOG_PRIMARY_BUTTON, DIALOG_SHADOW, FIELD_INPUT, FIELD_LABEL } from './ui/dialogStyles'
import { AI_TEMPLATE_EXAMPLE_PROMPTS, useAiTemplate } from '../common_logics/useAiTemplate'
import { useAiUnavailableReason } from '../common_logics/useAiDashboard'
import { quotaLabel, useAiQuota } from '../common_logics/useAiQuota'
import { countNotes } from '../lib/templates/editContent'
import { usePlatform } from '../lib/platform/usePlatform'
import type { TemplateContent } from '../types/template'

const WORKING_STEPS = [
  { chip: 'Reading', message: 'Reading your request…' },
  { chip: 'Planning', message: 'Planning the groups…' },
  { chip: 'Writing', message: 'Writing sample notes…' },
  { chip: 'Checking', message: 'Checking the result…' },
]

interface AiTemplateDialogProps {
  /** "Modify with AI": the template being changed; the result replaces it only on confirm. */
  currentContent?: TemplateContent
  onClose: () => void
  /** Save (new) or Use this (modify). `name` is only asked for a new template. */
  onAccept: (name: string, content: TemplateContent) => void | Promise<void>
  /** Label of the final button when creating, e.g. "Create workspace". */
  acceptLabel?: string
  /** Shown beside the prompt when the AI is unavailable and the guide is switched on. */
  onUseGuide?: () => void
}

/** How many group names the result summary lists before "+N more". */
const MAX_GROUP_CHIPS = 6

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

/**
 * Generate with AI for templates: a prompt, a cancellable wait for the backend's model
 * (up to ~95 s), then a preview. Nothing is saved until the user accepts. Render it only
 * while it should be open (it has no `isOpen` prop).
 */
export function AiTemplateDialog({ currentContent, onClose, onAccept, acceptLabel = 'Save template', onUseGuide }: AiTemplateDialogProps) {
  const { isMobile } = usePlatform()
  const ai = useAiTemplate({ currentContent })
  const unavailable = useAiUnavailableReason()
  const { quota, exhausted } = useAiQuota()
  const quotaText = unavailable ? null : quotaLabel(quota)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const modifying = currentContent !== undefined
  const finalName = name.trim() || ai.preview?.name || 'AI template'

  async function accept() {
    if (!ai.preview || saving) return
    setSaving(true)
    try {
      await onAccept(finalName, ai.preview.content)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={modifying ? 'Modify with AI' : 'Generate with AI'}
      variant={isMobile ? 'full-page' : 'center'}
      overlayClassName={DIALOG_OVERLAY}
      panelClassName={DIALOG_SHADOW}
    >
      <div className="flex min-h-0 flex-col gap-4 p-1 text-left">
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
              <span className={FIELD_LABEL}>{modifying ? 'What should change?' : 'What board do you want?'}</span>
              <textarea
                autoFocus
                value={ai.prompt}
                onChange={(e) => ai.setPrompt(e.target.value)}
                maxLength={500}
                rows={ai.prompt === '' ? 3 : 6}
                placeholder={modifying ? 'For example: add a "Blocked" group' : 'For example: a board for planning a wedding'}
                className={`${FIELD_INPUT} resize-none`}
              />
            </label>
            {!modifying && ai.prompt === '' && (
              <div className="flex flex-wrap gap-2">
                {AI_TEMPLATE_EXAMPLE_PROMPTS.map((example, index) => (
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

            {unavailable && (
              <p className="text-sm text-body">
                {unavailable}
                {onUseGuide && (
                  <>
                    {' '}
                    <button type="button" onClick={onUseGuide} className="font-bold underline hover:opacity-70">
                      Use the AI Guide instead
                    </button>
                  </>
                )}
              </p>
            )}
            {quotaText && <p className="text-sm font-medium text-body">{quotaText}</p>}
            <FormError message={ai.error} />

            <div className="flex justify-end gap-3">
              <Button type="button" variant="secondary" onClick={ai.preview ? ai.backToForm : onClose}>
                {ai.preview ? 'Back' : 'Cancel'}
              </Button>
              <Button type="submit" disabled={ai.prompt.trim() === '' || unavailable !== null || exhausted || ai.coolingDown} className={DIALOG_PRIMARY_BUTTON}>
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
            <AiStage state={ai.error ? 'fail' : 'success'} label={ai.error ? 'Oops' : 'Done!'} className="h-40" catClassName="-mb-6 h-44" />
            {!modifying && (
              <label className="flex flex-col gap-1.5">
                <span className={FIELD_LABEL}>Name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder={ai.preview.name} maxLength={200} className={FIELD_INPUT} />
              </label>
            )}
            <div className="flex flex-col gap-2 border-2 border-ink bg-panel p-3 shadow-card">
              <p className="text-sm font-bold text-fg">
                {plural(ai.preview.content.groups.length, 'group')} · {plural(countNotes(ai.preview.content), 'sample note')}
              </p>
              <ul className="flex flex-wrap gap-1.5">
                {ai.preview.content.groups.slice(0, MAX_GROUP_CHIPS).map((group, i) => (
                  <li key={group.key} className={`${aiExampleChipClass(i)} max-w-full truncate hover:translate-y-0`}>
                    {group.name}
                  </li>
                ))}
                {ai.preview.content.groups.length > MAX_GROUP_CHIPS && (
                  <li className="px-1 py-1 text-xs font-medium text-muted">+{ai.preview.content.groups.length - MAX_GROUP_CHIPS} more</li>
                )}
              </ul>
            </div>
            <FormError message={ai.error} />
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button type="button" variant="ghost" onClick={ai.backToForm}>
                Edit
              </Button>
              <Button type="button" variant="secondary" onClick={ai.generate} disabled={ai.coolingDown || exhausted || saving} aria-label="Regenerate">
                <AnimatedIcon icon={SyncIcon} size={16} />
              </Button>
              <Button type="button" className={DIALOG_PRIMARY_BUTTON} onClick={accept} disabled={saving}>
                {modifying ? 'Use this' : acceptLabel}
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
