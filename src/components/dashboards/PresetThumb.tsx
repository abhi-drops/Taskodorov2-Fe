import type { DashboardConfig, WidgetType } from '../../types/dashboard'

/** A block colour per widget kind, from the sticky palette, so a thumb hints at what is on it. */
const BLOCK_COLORS: Record<WidgetType, string> = {
  stat: 'bg-sticky-yellow',
  bar: 'bg-sticky-blue',
  line: 'bg-sticky-green',
  area: 'bg-sticky-green',
  pie: 'bg-sticky-coral',
  donut: 'bg-sticky-coral',
  progress: 'bg-sticky-blue',
  table: 'bg-slate-300',
  list: 'bg-slate-300',
  heatmap: 'bg-sticky-green',
  text: 'bg-slate-200',
}

/**
 * A tiny picture of a dashboard's layout, drawn from its real config: a block per widget at
 * its grid position, coloured by widget kind. Decorative, like `TemplateThumb`: the name
 * always sits beside it. Without a `config` it is an empty panel (Blank).
 */
export function PresetThumb({ config, className = 'h-24' }: { config?: DashboardConfig; className?: string }) {
  const widgets = config?.widgets ?? []
  const columns = config?.columns ?? 12
  const rows = Math.max(1, ...widgets.map((w) => w.layout.y + w.layout.h))
  return (
    <div aria-hidden="true" className={`relative border border-edge bg-panel ${className}`}>
      {widgets.map((widget) => {
        const { x, y, w, h } = widget.layout
        return (
          <span
            key={widget.id}
            className={`absolute border border-ink/70 ${BLOCK_COLORS[widget.type]}`}
            style={{
              left: `calc(${(x / columns) * 100}% + 3px)`,
              top: `calc(${(y / rows) * 100}% + 3px)`,
              width: `calc(${(w / columns) * 100}% - 3px)`,
              height: `calc(${(h / rows) * 100}% - 3px)`,
            }}
          />
        )
      })}
    </div>
  )
}
