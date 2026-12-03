import { AppShell } from '../components/AppShell'
import { AnimatedIcon } from '../components/ui/AnimatedIcon'
import { ChevronDownIcon } from '../components/ui/icons'
import { Icon } from '../components/ui/Icon'
import { Tabs } from '../components/ui/Tabs'
import { BasicNoteCard } from '../components/ui/BasicNoteCard'
import { CounterNoteCard } from '../components/ui/CounterNoteCard'
import { ListNoteCard } from '../components/ui/ListNoteCard'
import {
  SWATCH_CLASSES,
  SWATCH_OPTIONS,
  SWATCH_STATUS_BG_CLASSES,
  SWATCH_STATUS_TEXT_CLASSES,
} from '../components/ui/swatchColors'
import { resolveNoteColor } from '../lib/notes/resolveNoteColor'
import { useSearchFilter } from '../common_logics/useSearchFilter'
import type { PriorityFilter, StatusFilter } from '../common_logics/useSearchFilter'
import searchIcon from '../assets/search.png'

const STATUS_OPTIONS: { label: string; value: StatusFilter }[] = [
  { label: 'Completed', value: 'completed' },
  { label: 'Incomplete', value: 'incomplete' },
]

const PRIORITY_OPTIONS: { label: string; value: PriorityFilter }[] = [
  { label: 'High', value: 'high' },
  { label: 'Medium', value: 'medium' },
  { label: 'Low', value: 'low' },
]

function chipClass(active: boolean) {
  // `ink`, the one dark token the whole app uses now (style-guide.md) —
  // `nav-dark` was retired 2026-10-25, it read as near-black everywhere it hid.
  return `rounded-card px-3.5 py-1.5 text-sm font-medium transition ${
    active ? 'bg-ink text-white' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
  }`
}

function highlight(text: string, query: string) {
  const lower = text.toLowerCase()
  const parts: React.ReactNode[] = []
  let from = 0
  let at = lower.indexOf(query)
  while (at >= 0) {
    if (at > from) parts.push(text.slice(from, at))
    parts.push(
      <mark key={at} className="rounded-sm bg-sticky-yellow px-0.5 text-black">
        {text.slice(at, at + query.length)}
      </mark>,
    )
    from = at + query.length
    at = lower.indexOf(query, from)
  }
  if (from < text.length) parts.push(text.slice(from))
  return parts
}

function formatStatusDate(ts: number) {
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export default function SearchPage() {
  const {
    groups,
    searchText,
    setSearchText,
    selectedGroupId,
    setSelectedGroupId,
    filtersExpanded,
    setFiltersExpanded,
    statusFilter,
    toggleStatus,
    priorityFilter,
    togglePriority,
    colorFilter,
    toggleColor,
    results,
    groupsById,
    refresh,
    query,
    statusMatches,
  } = useSearchFilter()

  const groupTabOptions = [{ label: 'All', value: 'all' }, ...groups.map((g) => ({ label: g.name, value: g.id }))]

  return (
    <AppShell>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 lg:max-w-6xl">
        <div className="flex flex-col gap-4">
          <div className="relative">
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="search ...."
              className="w-full rounded-card border border-hairline bg-field px-3.5 py-2.5 pr-10 text-slate-900 dark:text-fg outline-none focus:ring-2 focus:ring-accent-purple"
            />
            <Icon
              src={searchIcon}
              alt=""
              size={18}
              className="theme-invert pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
            />
          </div>

          <button
            type="button"
            onClick={() => setFiltersExpanded(!filtersExpanded)}
            className="flex items-center gap-1.5 self-start text-sm font-medium text-body"
          >
            Filter
            <AnimatedIcon
              icon={ChevronDownIcon}
              size={14}
              className={`transition-transform ${filtersExpanded ? 'rotate-180' : ''}`}
            />
          </button>

          {filtersExpanded && (
            <div className="flex flex-col gap-4 rounded-card bg-paper p-4 shadow-card">
              <div>
                <p className="mb-2 text-sm font-medium text-body">Status</p>
                <div className="flex flex-wrap gap-2">
                  {STATUS_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => toggleStatus(option.value)}
                      className={chipClass(statusFilter.has(option.value))}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-sm font-medium text-body">Priority</p>
                <div className="flex flex-wrap gap-2">
                  {PRIORITY_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => togglePriority(option.value)}
                      className={chipClass(priorityFilter.has(option.value))}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-sm font-medium text-body">Color</p>
                <div className="flex items-center gap-3">
                  {SWATCH_OPTIONS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={color}
                      onClick={() => toggleColor(color)}
                      className={`h-8 w-8 rounded-full transition ${SWATCH_CLASSES[color]} ${
                        colorFilter.has(color) ? 'ring-2 ring-ink ring-offset-2 ring-offset-paper' : ''
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          <Tabs options={groupTabOptions} value={selectedGroupId} onChange={setSelectedGroupId} />
        </div>

        <div className="flex flex-col gap-3 md:block md:columns-2 lg:columns-3 lg:gap-4">
          {results.length === 0 && <p className="text-sm text-muted">No notes match.</p>}
          {results.map((note) => {
            const group = groupsById.get(note.groupId)
            if (!group) return null
            const card =
              note.type === 'counter' ? (
                <CounterNoteCard note={note} group={group} onChange={refresh} />
              ) : note.type === 'list' ? (
                <ListNoteCard note={note} group={group} onChange={refresh} />
              ) : (
                <BasicNoteCard note={note} group={group} onChange={refresh} />
              )
            const matchedStatuses = statusMatches.get(note.id)
            const noteColor = resolveNoteColor(note, group)
            return (
              <div key={note.id} className="md:mb-4 md:break-inside-avoid">
                {card}
                {matchedStatuses && (
                  <div
                    className={`mt-2 flex flex-col gap-2 rounded-card px-3 py-2 ${SWATCH_STATUS_BG_CLASSES[noteColor]} ${SWATCH_STATUS_TEXT_CLASSES[noteColor]}`}
                  >
                    <span className="text-[11px] font-medium opacity-70">
                      {matchedStatuses.length === 1 ? 'Matched status' : `${matchedStatuses.length} matched statuses`}
                    </span>
                    <ul className="flex flex-col gap-1.5">
                      {matchedStatuses.map((status) => (
                        <li key={status.id} className="flex flex-col">
                          <span className="text-[11px] font-medium opacity-70">{formatStatusDate(status.createdAt)}</span>
                          <p className="break-words text-sm font-semibold leading-snug">{highlight(status.text, query)}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </AppShell>
  )
}
