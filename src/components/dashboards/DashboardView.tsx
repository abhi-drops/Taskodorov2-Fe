import { useState } from 'react'
import type { DashboardConfig, DashboardWidget } from '../../types/dashboard'
import type { DashboardData, FieldContext } from '../../lib/dashboards/fields'
import { packLayout, readingOrder } from '../../lib/dashboards/layout'
import { useElementSize } from '../../lib/layout/useElementSize'
import { usePlatform } from '../../lib/platform/usePlatform'
import { WIDGET_REGISTRY } from './widgetRegistry'
import { useWidgetResults, type WidgetOutcome } from './useWidgetResults'
import { TableWidget } from './simpleWidgets'
import { WidgetExpandDialog } from './WidgetExpandDialog'
import { AnimatedIcon } from '../ui/AnimatedIcon'
import { ExpandIcon, TableIcon } from '../ui/icons'
import { statColor } from '../../lib/dashboards/palette'
import { PATTERN_STYLE } from '../../lib/dashboards/patterns'
import type { CSSProperties } from 'react'

/** One grid row's height: `h` maps to a predictable height. */
const ROW_UNIT = 88
const GAP = 12
/** Below this content width the 12-column grid becomes 6 columns (tablet). */
const TABLET_WIDTH = 760

interface WidgetFrameProps {
  widget: DashboardWidget
  outcome: WidgetOutcome | undefined
  /** Stat cards: position among the stat cards, for the automatic colour cycle. */
  colorIndex?: number
  selected?: boolean
  /** Edit mode: the whole card selects the widget, and the view-only buttons are hidden. */
  onSelect?: () => void
}

/** Types that can flip to a table of their numbers, or open full size. */
const TABLE_TYPES = ['bar', 'line', 'area', 'pie', 'donut', 'heatmap', 'progress']
const EXPAND_TYPES = [...TABLE_TYPES, 'table', 'list']

const HEADER_BUTTON =
  'flex h-6 w-6 items-center justify-center rounded-card border-2 border-ink text-ink shadow-card transition hover:bg-sticky-yellow'

/**
 * A widget's card. Charts sit on paper with an ink chip edge and their title on a small
 * chip tab across the top edge, like a group's chip on its column; stat cards are filled
 * with a sticky colour like a note. View mode adds "show as table" and "expand" buttons.
 */
export function WidgetFrame({ widget, outcome, colorIndex, selected = false, onSelect }: WidgetFrameProps) {
  const info = WIDGET_REGISTRY[widget.type]
  const Body = info.component
  const selectable = onSelect !== undefined
  const isStat = widget.type === 'stat'
  const [showTable, setShowTable] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const result = outcome?.result
  const canAct = !selectable && result !== undefined

  const content =
    outcome === undefined ? (
      <p className="m-auto text-sm text-muted">Loading…</p>
    ) : outcome.error !== undefined ? (
      <p className={`m-auto text-center text-sm ${isStat ? 'text-black/70' : 'text-muted'}`}>{outcome.error}</p>
    ) : showTable ? (
      <TableWidget widget={widget} result={outcome.result} />
    ) : (
      <Body widget={widget} result={outcome.result} thisWeek={outcome.thisWeek} colorIndex={colorIndex} />
    )

  return (
    <section
      aria-label={widget.title || info.label}
      onClick={onSelect}
      onKeyDown={selectable ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect()) : undefined}
      tabIndex={selectable ? 0 : undefined}
      role={selectable ? 'button' : undefined}
      aria-pressed={selectable ? selected : undefined}
      // `relative`: anchors the title tab and buttons, and contains the charts' hidden data
      // tables (`sr-only` is absolute), which would otherwise lengthen the whole page.
      className={`dash-card relative flex h-full min-h-0 min-w-0 flex-col rounded-card shadow-card ${
        isStat ? 'dash-pattern gap-1 border-2 border-ink p-3' : 'border-2 border-line bg-paper p-3 pt-5'
      } ${selectable ? 'cursor-pointer outline-offset-2' : ''} ${selected ? 'outline-[3px] outline-accent-purple outline' : ''}`}
      style={
        isStat
          ? {
              background: statColor(widget.style, colorIndex),
              ...PATTERN_STYLE,
            }
          : undefined
      }
    >
      {isStat ? (
        <h3 className="dash-pop truncate text-sm font-medium text-black/75">{widget.title}</h3>
      ) : (
        widget.title && (
          <h3 className="dash-tab absolute -top-3 left-3 max-w-[calc(100%-6rem)] truncate rounded-card border-2 border-ink bg-white px-2 py-0.5 font-display text-xs font-bold text-ink shadow-card">
            {widget.title}
          </h3>
        )
      )}

      {canAct && (TABLE_TYPES.includes(widget.type) || EXPAND_TYPES.includes(widget.type)) && (
        <div className="absolute -top-3 right-3 flex gap-1.5">
          {TABLE_TYPES.includes(widget.type) && (
            <button
              type="button"
              onClick={() => setShowTable((v) => !v)}
              aria-pressed={showTable}
              aria-label={showTable ? `Show ${widget.title || 'widget'} as a chart` : `Show ${widget.title || 'widget'} as a table`}
              title={showTable ? 'Show chart' : 'Show as table'}
              className={`${HEADER_BUTTON} ${showTable ? 'bg-sticky-yellow' : 'bg-white'}`}
            >
              <AnimatedIcon icon={TableIcon} size={13} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-label={`Expand ${widget.title || 'widget'}`}
            title="Expand"
            className={`${HEADER_BUTTON} bg-white`}
          >
            <AnimatedIcon icon={ExpandIcon} size={13} />
          </button>
        </div>
      )}

      {content}

      {expanded && result && <WidgetExpandDialog widget={widget} result={result} onClose={() => setExpanded(false)} />}
    </section>
  )
}

interface DashboardViewProps {
  config: DashboardConfig
  data: DashboardData | null
  fields: FieldContext | null
  /** Edit mode: clicking a widget selects it. */
  selectedId?: string | null
  onSelect?: (id: string) => void
}

/**
 * Lays a validated config's widgets out on a CSS grid. The collapse to narrower screens
 * is derived here at render time (nothing mobile-specific is stored in a config):
 * 12 columns when wide, 6 on a tablet-width container, and on the mobile layout one
 * column in reading order, with small numbers paired two per row.
 */
export function DashboardView({ config, data, fields, selectedId = null, onSelect }: DashboardViewProps) {
  const { isMobile } = usePlatform()
  const [ref, { width }] = useElementSize<HTMLDivElement>()
  const results = useWidgetResults(config.widgets, data, fields)
  // Widgets settle in once, staggered in reading order (capped so big dashboards don't drag).
  const order = new Map(readingOrder(config.widgets).map((w, i) => [w.id, i]))
  const enter = (id: string) => ({ '--enter-delay': `${Math.min(order.get(id) ?? 0, 10) * 45}ms` }) as CSSProperties
  // Stat cards without a pinned colour take the next sticky colour in reading order.
  const statIndex = new Map(
    readingOrder(config.widgets)
      .filter((w) => w.type === 'stat')
      .map((w, i) => [w.id, i]),
  )

  const frame = (widget: DashboardWidget) => (
    <WidgetFrame
      widget={widget}
      outcome={results.get(widget.id)}
      colorIndex={statIndex.get(widget.id)}
      selected={selectedId === widget.id}
      onSelect={onSelect ? () => onSelect(widget.id) : undefined}
    />
  )

  if (config.widgets.length === 0) {
    return (
      <div className="border border-dashed border-edge p-8 text-center text-sm text-muted">This dashboard has no widgets yet.</div>
    )
  }

  if (isMobile) {
    return (
      <div className="grid grid-cols-2 gap-3">
        {readingOrder(config.widgets).map((widget) => {
          const info = WIDGET_REGISTRY[widget.type]
          const pair = widget.type === 'stat' && widget.layout.w <= 4
          return (
            <div
              key={widget.id}
              // pt-3: room for the title tab that sits across the card's top edge.
              className={`dash-enter pt-3 ${pair ? 'col-span-1' : 'col-span-2'}`}
              style={{ ...enter(widget.id), height: Math.max(info.mobileMinHeight, widget.layout.h * ROW_UNIT * (pair ? 0.6 : 0.75)) }}
            >
              {frame(widget)}
            </div>
          )
        })}
      </div>
    )
  }

  const tablet = width > 0 && width < TABLET_WIDTH
  const columns = tablet ? Math.ceil(config.columns / 2) : config.columns
  const placed = packLayout(config.widgets, columns, tablet ? config.columns / columns : 1)

  return (
    <div
      ref={ref}
      className="grid"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gridAutoRows: ROW_UNIT, gap: GAP }}
    >
      {placed.map(({ widget, x, y, w, h }) => (
        <div
          key={widget.id}
          className="dash-enter min-w-0 pt-3"
          style={{ ...enter(widget.id), gridColumn: `${x + 1} / span ${w}`, gridRow: `${y + 1} / span ${h}` }}
        >
          {frame(widget)}
        </div>
      ))}
    </div>
  )
}
