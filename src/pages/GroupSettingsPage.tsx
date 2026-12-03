import { useState, type FocusEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { AppShell } from '../components/AppShell'
import { PowerToolsDesktopLayout } from '../components/PowerToolsSidebar'
import { DANGER_CHIP } from '../components/SidebarPanelLayout'
import { GroupSettingsFields } from '../components/GroupSettingsFields'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { AnimatedIcon } from '../components/ui/AnimatedIcon'
import { BackLink } from '../components/ui/BackLink'
import { ChevronLeftIcon, TrashIcon } from '../components/ui/icons'
import { useGroupSettings } from '../common_logics/useGroupSettings'
import { usePlatform } from '../lib/platform/usePlatform'

export default function GroupSettingsPage() {
  const { groupId } = useParams<{ groupId: string }>()
  const navigate = useNavigate()
  const { isMobile } = usePlatform()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const {
    group,
    siblingGroups,
    status,
    updateName,
    updateSortedBy,
    updateNoteColorMode,
    updateOnCheckMoveTo,
    updateResetOnMove,
    updateHideAfterMode,
    updateHideAfterAmount,
    updateHideAfterUnit,
    remove,
  } = useGroupSettings(groupId ?? '')

  async function handleDelete() {
    await remove()
    navigate('/settings')
  }

  if (status === 'loading') {
    return (
      <AppShell>
        <p className="text-center text-muted">Loading…</p>
      </AppShell>
    )
  }

  if (!group) {
    return (
      <AppShell>
        <p className="text-center text-muted">This group no longer exists.</p>
      </AppShell>
    )
  }

  const currentGroup = group

  function handleNameBlur(e: FocusEvent<HTMLInputElement>) {
    const trimmed = e.target.value.trim()
    if (!trimmed) {
      e.target.value = currentGroup.name
      return
    }
    if (trimmed !== currentGroup.name) updateName(trimmed)
  }

  const fields = (
    <>
      <GroupSettingsFields
        sortedBy={group.sortedBy}
        noteColorMode={group.noteColorMode}
        onCheckMoveTo={group.onCheckMoveToGroupId}
        resetOnMove={group.resetOnMove}
        hideAfterMode={group.hideAfterMode}
        hideAfterAmount={group.hideAfterAmount}
        hideAfterUnit={group.hideAfterUnit}
        siblingGroups={siblingGroups}
        onSortedByChange={updateSortedBy}
        onNoteColorModeChange={updateNoteColorMode}
        onCheckMoveToChange={updateOnCheckMoveTo}
        onResetOnMoveChange={updateResetOnMove}
        onHideAfterModeChange={updateHideAfterMode}
        onHideAfterAmountChange={updateHideAfterAmount}
        onHideAfterUnitChange={updateHideAfterUnit}
      />

      <button type="button" onClick={() => setConfirmDelete(true)} className={DANGER_CHIP}>
        <AnimatedIcon icon={TrashIcon} size={16} />
        Delete This Group
      </button>
    </>
  )

  const nameField = (
    <input
      key={group.id}
      defaultValue={group.name}
      onBlur={handleNameBlur}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
      aria-label="Group name"
      className="w-full bg-transparent font-display text-2xl font-bold text-fg outline-none"

    />
  )

  return (
    <AppShell>
      {isMobile ? (
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-6">
          <div className="flex items-center gap-3">
            <Link
              to="/settings"
              aria-label="Back to Settings"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-line bg-white text-ink shadow-card hover:opacity-90 dark:bg-paper dark:text-fg"
            >
              <AnimatedIcon icon={ChevronLeftIcon} size={18} />
            </Link>
            <div className="min-w-0 flex-1">
              {nameField}
              <p className="text-body">Group settings</p>
            </div>
          </div>
          {fields}
        </div>
      ) : (
        <PowerToolsDesktopLayout activeTab="groups">
          <div className="flex flex-col gap-6">
            <BackLink />
            <div>
              {nameField}
              <p className="text-body">Group settings</p>
            </div>
            <div className="flex flex-col gap-6">{fields}</div>
          </div>
        </PowerToolsDesktopLayout>
      )}

      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        title="Delete group"
        message={`Delete "${group.name}" and every note in it? This can't be undone.`}
      />
    </AppShell>
  )
}
