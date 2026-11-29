import type { DashboardConfig, DashboardWidget } from '../../types/dashboard'
import type { DashboardData, FieldContext } from '../../lib/dashboards/fields'
import { packLayout, readingOrder } from '../../lib/dashboards/layout'
import { useElementSize } from '../../lib/layout/useElementSize'
import { usePlatform } from '../../lib/platform/usePlatform'
import { WIDGET_REGISTRY } from './widgetRegistry'
import { useWidgetResults, type WidgetOutcome } from './useWidgetResults'

/** One grid row's height: `h` maps to a predictable height. */
const ROW_UNIT = 88
const GAP = 12
/** Below this content width the 12-column grid becomes 6 columns (tablet). */
const TABLET_WIDTH = 760
interface WidgetFrameProps {
  widget: DashboardWidget
  outcome: WidgetOutcome | undefined
  selected?: boolean
  onSelect?: () => void
}

/** A widget's card: title, then its content, or a loading/error state in its place. */
export function WidgetFrame({ widget, outcome, selected = false, onSelect }: WidgetFrameProps) {
  const info = WIDGET_REGISTRY[widget.type]
  const Body = info.component
  const selectable = onSelect !== undefined
  return (
    <section
      aria-label={widget.title || info.label}
      onClick={onSelect}
      onKeyDown={selectable ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect()) : undefined}
      tabIndex={selectable ? 0 : undefined}
      role={selectable ? 'button' : undefined}
      aria-pressed={selectable ? selected : undefined}
      // `relative`: contains the charts' visually hidden data tables (`sr-only` is absolute),
      // which would otherwise escape a scrolling parent and lengthen the whole page.
      className={`relative flex h-full min-h-0 min-w-0 flex-col gap-2 border border-edge bg-paper p-3 shadow-card ${
        selectable ? 'cursor-pointer outline-offset-2 hover:border-line' : ''
      } ${selected ? 'outline-[3px] outline-accent-purple outline' : ''}`}
    >
      {widget.type !== 'text' && widget.title && (
        <h3 className="truncate text-sm font-medium text-fg">{widget.title}</h3>
      )}
      {outcome === undefined ? (
        <p className="m-auto text-sm text-muted">Loading…</p>
      ) : outcome.error !== undefined ? (
        <p className="m-auto text-center text-sm text-muted">{outcome.error}</p>
      ) : (
        <Body widget={widget} result={outcome.result} />
      )}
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

  const frame = (widget: DashboardWidget) => (
    <WidgetFrame
      widget={widget}
      outcome={results.get(widget.id)}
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
              className={pair ? 'col-span-1' : 'col-span-2'}
              style={{ height: Math.max(info.mobileMinHeight, widget.layout.h * ROW_UNIT * (pair ? 0.6 : 0.75)) }}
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
        <div key={widget.id} className="min-w-0" style={{ gridColumn: `${x + 1} / span ${w}`, gridRow: `${y + 1} / span ${h}` }}>
          {frame(widget)}
        </div>
      ))}
    </div>
  )
}
