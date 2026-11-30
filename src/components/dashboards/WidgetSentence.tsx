import { useState, type ReactNode } from 'react'
import { AnimatedIcon } from '../ui/AnimatedIcon'
import { ChevronDownIcon, CloseIcon, PlusIcon } from '../ui/icons'
import { categoryValues, findField, type DashboardData, type FieldContext } from '../../lib/dashboards/fields'
import {
  CLAUSE_KINDS,
  MEASURES,
  QUICK_STARTS,
  SPLIT_OPTIONS,
  SUBJECTS,
  TIME_OPTIONS,
  TYPE_PHRASES,
  addClause,
  autoTitle,
  clauseField,
  detectMeasure,
  readFilters,
  removeFilter,
  setClauseValue,
  setSubject,
  setTime,
  titleFollowsSentence,
  typeHint,
  type Clause,
} from '../../lib/dashboards/sentence'
import { WIDGET_TYPES, type DashboardWidget, type WidgetQuery, type WidgetType } from '../../types/dashboard'

/** Which word's choices the tray is showing. */
type Open =
  | { kind: 'measure' | 'subject' | 'time' | 'split' | 'type' | 'add' | 'quick' }
  | { kind: 'clause'; index: number }
  | { kind: 'new-clause'; clause: Clause['kind'] }
  | null

interface WidgetSentenceProps {
  widget: DashboardWidget
  data: DashboardData | null
  fields: FieldContext | null
  /** One patch per choice (query, type and maybe title together), so it's one undo step. */
  onChange: (patch: Partial<DashboardWidget>) => void
}

/** A tappable word in the sentence: a small light chip, yellow while its choices are open. */
function Token({ active, onClick, children, label }: { active: boolean; onClick: () => void; children: ReactNode; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={active}
      aria-label={`${label}: ${typeof children === 'string' ? children : ''}`}
      // Reads as highlighted text in the sentence (a marker stroke and an underline), not a
      // boxed button: boxed chips on every word made the sentence feel crowded.
      className={`mx-[3px] inline rounded-sm px-0.5 font-semibold underline decoration-2 underline-offset-[5px] transition-colors [box-decoration-break:clone] ${
        active
          ? 'bg-sticky-yellow text-black decoration-ink'
          : 'bg-sticky-yellow/30 text-fg decoration-sticky-yellow hover:bg-sticky-yellow/60'
      }`}
    >
      {children}
    </button>
  )
}

function Choice({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`rounded-card border-2 border-ink px-2 py-1 text-left text-sm text-ink shadow-card transition-colors ${
        selected ? 'bg-sticky-yellow font-semibold' : 'bg-white hover:bg-slate-50'
      }`}
    >
      {children}
    </button>
  )
}

/**
 * The widget's data as one plain-English sentence ("Show the number of checked notes
 * created in the last 7 days, split by group, as a bar chart"). Each bold word opens its
 * choices in a tray underneath; quick starts fill in a whole sentence. The phrases and their
 * mapping to queries live in `lib/dashboards/sentence.ts`.
 */
export function WidgetSentence({ widget, data, fields, onChange }: WidgetSentenceProps) {
  const [open, setOpen] = useState<Open>(null)
  const query = widget.query
  if (!query) return null

  const { subject, time, clauses, other } = readFilters(query)
  const measure = detectMeasure(query)
  const split = query.groupBy ? SPLIT_OPTIONS[query.source].find((o) => o.value === query.groupBy) : undefined
  const hint = typeHint(widget.type, query)
  const toggle = (next: NonNullable<Open>) => setOpen((cur) => (JSON.stringify(cur) === JSON.stringify(next) ? null : next))
  const isOpen = (kind: string) => open?.kind === kind

  /** Applies a new query (and type); the title follows along unless the user wrote their own. */
  function apply(nextQuery: WidgetQuery, nextType: WidgetType = widget.type) {
    const patch: Partial<DashboardWidget> = { query: nextQuery }
    if (nextType !== widget.type) patch.type = nextType
    if (titleFollowsSentence(widget)) patch.title = autoTitle(nextQuery)
    onChange(patch)
    setOpen(null)
  }

  function values(kind: Clause['kind']) {
    const field = findField(query!.source, clauseField(kind, query!.source))
    return field && data && fields ? categoryValues(field, data, fields) : []
  }

  const groupsMeasure = measure?.label.endsWith(' in')

  let tray: ReactNode = null
  if (open?.kind === 'quick') {
    tray = QUICK_STARTS.map((q) => (
      <Choice
        key={q.label}
        selected={false}
        onClick={() => {
          onChange({ query: q.query, type: q.type, title: q.label })
          setOpen(null)
        }}
      >
        {q.label}
      </Choice>
    ))
  } else if (open?.kind === 'measure') {
    tray = MEASURES[query.source].map((m) => (
      <Choice key={m.id} selected={measure?.id === m.id} onClick={() => apply({ ...query, metric: m.metric })}>
        {m.label}
      </Choice>
    ))
  } else if (open?.kind === 'subject') {
    tray = (['notes', 'activity', 'groups'] as const).map((source) => (
      <div key={source} className="flex w-full flex-col gap-1.5">
        <span className="text-xs text-muted">{source === 'notes' ? 'Notes as they are now' : source === 'activity' ? 'Things that happened' : 'The board'}</span>
        <div className="flex flex-wrap gap-1.5">
          {SUBJECTS.filter((s) => s.source === source).map((s) => (
            <Choice key={s.id} selected={subject.id === s.id} onClick={() => apply(setSubject(query, s))}>
              {s.label}
            </Choice>
          ))}
        </div>
      </div>
    ))
  } else if (open?.kind === 'time') {
    tray = TIME_OPTIONS.map((t) => (
      <Choice key={t.id} selected={time.id === t.id} onClick={() => apply(setTime(query, t))}>
        {t.label}
      </Choice>
    ))
  } else if (open?.kind === 'split') {
    tray = [{ value: undefined, label: 'nothing (one total)' }, ...SPLIT_OPTIONS[query.source]].map((o) => (
      <Choice key={o.value ?? 'none'} selected={query.groupBy === o.value} onClick={() => apply({ ...query, groupBy: o.value })}>
        {o.label}
      </Choice>
    ))
  } else if (open?.kind === 'type') {
    tray = WIDGET_TYPES.filter((t) => t !== 'text').map((t) => (
      <Choice key={t} selected={widget.type === t} onClick={() => apply(query, t)}>
        {TYPE_PHRASES[t]}
      </Choice>
    ))
  } else if (open?.kind === 'add') {
    tray = CLAUSE_KINDS.filter((k) => k.sources.includes(query.source)).map((k) => (
      <Choice key={k.kind} selected={false} onClick={() => setOpen({ kind: 'new-clause', clause: k.kind })}>
        {k.label} …
      </Choice>
    ))
  } else if (open?.kind === 'new-clause' || open?.kind === 'clause') {
    const kind = open.kind === 'clause' ? clauses.find((c) => c.index === open.index)!.kind : open.clause
    const current = open.kind === 'clause' ? clauses.find((c) => c.index === open.index)?.value : undefined
    const options = values(kind)
    tray =
      options.length === 0 ? (
        <p className="text-sm text-muted">Nothing to pick from in this workspace yet.</p>
      ) : (
        options.map((v) => (
          <Choice
            key={v}
            selected={current === v}
            onClick={() => apply(open.kind === 'clause' ? setClauseValue(query, open.index, v) : addClause(query, kind, v))}
          >
            {v}
          </Choice>
        ))
      )
  }

  const trayTitle: Record<string, string> = {
    measure: 'What to show',
    subject: 'What to count',
    time: 'When',
    split: 'Split by',
    type: 'Show it as',
    add: 'Add a condition',
    quick: 'Start from',
    clause: 'Pick one',
    'new-clause': 'Pick one',
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-sm font-bold text-fg">What it shows</h3>
        {/* Quick starts live in the tray too, so they don't crowd the panel until wanted. */}
        <button
          type="button"
          onClick={() => toggle({ kind: 'quick' })}
          aria-expanded={isOpen('quick')}
          className="flex items-center gap-1 rounded-card px-1.5 py-0.5 text-xs font-medium text-body hover:bg-hairline hover:text-fg"
        >
          Quick start
          <AnimatedIcon icon={ChevronDownIcon} size={12} still />
        </button>
      </div>

      {/* The sentence itself: plain reading text with highlighted words. */}
      <p className="text-[15px] leading-8 text-fg">
        Show
        <Token label="What to show" active={isOpen('measure')} onClick={() => toggle({ kind: 'measure' })}>
          {measure?.label ?? 'a custom measure'}
        </Token>
        {groupsMeasure ? '' : ' of'}
        <Token label="What to count" active={isOpen('subject')} onClick={() => toggle({ kind: 'subject' })}>
          {subject.label}
        </Token>
        {query.source !== 'activity' && ' created'}
        <Token label="When" active={isOpen('time')} onClick={() => toggle({ kind: 'time' })}>
          {time.label}
        </Token>
        {clauses.map((c) => (
          <span key={c.index} className="whitespace-nowrap">
            {' '}
            {CLAUSE_KINDS.find((k) => k.kind === c.kind)?.label}
            <Token label="Condition" active={open?.kind === 'clause' && open.index === c.index} onClick={() => toggle({ kind: 'clause', index: c.index })}>
              {c.value}
            </Token>
            <button
              type="button"
              aria-label={`Remove ${c.value}`}
              onClick={() => apply(removeFilter(query, c.index))}
              className="inline-flex translate-y-0.5 text-muted hover:text-fg"
            >
              <AnimatedIcon icon={CloseIcon} size={14} />
            </button>
          </span>
        ))}
        <button
          type="button"
          onClick={() => toggle({ kind: 'add' })}
          aria-expanded={isOpen('add') || open?.kind === 'new-clause'}
          className="mx-1 inline-flex items-center gap-0.5 rounded-sm px-1 text-sm leading-6 text-muted underline decoration-dotted underline-offset-4 hover:bg-hairline hover:text-fg"
        >
          <AnimatedIcon icon={PlusIcon} size={12} />
          condition
        </button>
        {widget.type !== 'stat' && (
          <>
            , split by
            <Token label="Split by" active={isOpen('split')} onClick={() => toggle({ kind: 'split' })}>
              {split?.label ?? 'nothing'}
            </Token>
          </>
        )}
        , as
        <Token label="Show it as" active={isOpen('type')} onClick={() => toggle({ kind: 'type' })}>
          {TYPE_PHRASES[widget.type]}
        </Token>
        .
      </p>

      {open && (
        <div className="flex flex-col gap-2 border-2 border-ink bg-panel p-3 shadow-card" role="group" aria-label={trayTitle[open.kind]}>
          <div className="flex items-center justify-between">
            <span className="font-display text-sm font-bold text-fg">{trayTitle[open.kind]}</span>
            <button type="button" aria-label="Close" onClick={() => setOpen(null)} className="text-fg hover:opacity-70">
              <AnimatedIcon icon={CloseIcon} size={14} />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">{tray}</div>
        </div>
      )}

      {hint && (
        <div className="flex flex-wrap items-center gap-2 rounded-card bg-sticky-yellow/25 px-3 py-2 text-sm text-fg">
          <span className="min-w-0 flex-1">{hint.text}</span>
          <button
            type="button"
            onClick={() => apply({ ...query, ...hint.fix })}
            className="rounded-card border-2 border-ink bg-white px-2 py-0.5 text-xs font-medium text-ink shadow-card hover:bg-sticky-yellow"
          >
            Fix it
          </button>
        </div>
      )}

      {other > 0 && (
        <p className="text-xs text-muted">
          Plus {other} more condition{other === 1 ? '' : 's'} the sentence can't show. See Advanced below.
        </p>
      )}
    </div>
  )
}
