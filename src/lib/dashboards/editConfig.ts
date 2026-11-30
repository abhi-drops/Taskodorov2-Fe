import type { DashboardConfig, DashboardWidget, WidgetQuery, WidgetType } from '../../types/dashboard'
import { flowLayout, nextFreeRow, readingOrder } from './layout'
import { newWidgetId } from './presets'
import { autoTitle } from './sentence'

/**
 * Pure edits on a draft config, used by the dashboard editor (each returns a new config,
 * so undo/redo is just a stack of them). Same idea as `lib/templates/editContent.ts`.
 */

const DEFAULT_SIZE: Record<WidgetType, { w: number; h: number }> = {
  stat: { w: 3, h: 2 },
  bar: { w: 6, h: 4 },
  line: { w: 6, h: 4 },
  area: { w: 6, h: 4 },
  pie: { w: 4, h: 4 },
  donut: { w: 4, h: 4 },
  progress: { w: 6, h: 3 },
  table: { w: 6, h: 4 },
  list: { w: 4, h: 4 },
  heatmap: { w: 12, h: 2 },
  text: { w: 6, h: 2 },
}

/** A sensible starting query for a new widget of a type, so it shows something at once. */
export function defaultQuery(type: WidgetType): WidgetQuery | undefined {
  switch (type) {
    case 'text':
      return undefined
    case 'stat':
      return { source: 'notes' }
    case 'line':
    case 'area':
      return { source: 'activity', filters: [{ field: 'createdAt', op: 'gt', value: 'now-30d' }], groupBy: 'day' }
    case 'heatmap':
      return { source: 'activity', filters: [{ field: 'createdAt', op: 'gt', value: 'now-52w' }], groupBy: 'day' }
    case 'pie':
    case 'donut':
      return { source: 'notes', groupBy: 'priority' }
    case 'progress':
      return { source: 'notes', groupBy: 'group', metric: { agg: 'avg', field: 'completed' } }
    case 'list':
      return { source: 'notes', groupBy: 'group', sort: { by: 'value', dir: 'desc' }, limit: 5 }
    default:
      return { source: 'notes', groupBy: 'group' }
  }
}

export function addWidget(config: DashboardConfig, type: WidgetType): { config: DashboardConfig; id: string } {
  const size = DEFAULT_SIZE[type]
  const w = Math.min(size.w, config.columns)
  const widget: DashboardWidget = {
    id: newWidgetId(),
    type,
    // The sentence's own title, so it keeps following the sentence as it's edited.
    title: type === 'text' ? '' : autoTitle(defaultQuery(type)),
    layout: { x: 0, y: nextFreeRow(config.widgets), w, h: size.h },
    ...(type === 'text' ? { text: 'Write a note or a heading here.' } : { query: defaultQuery(type) }),
  }
  return { config: { ...config, widgets: [...config.widgets, widget] }, id: widget.id }
}

export function patchWidget(config: DashboardConfig, id: string, patch: Partial<DashboardWidget>): DashboardConfig {
  return { ...config, widgets: config.widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)) }
}

export function patchQuery(config: DashboardConfig, id: string, patch: Partial<WidgetQuery>): DashboardConfig {
  return {
    ...config,
    widgets: config.widgets.map((w) => {
      if (w.id !== id || !w.query) return w
      const query = { ...w.query, ...patch }
      // Drop keys set to undefined, so the stored JSON stays clean.
      for (const key of Object.keys(query) as (keyof WidgetQuery)[]) if (query[key] === undefined) delete query[key]
      return { ...w, query }
    }),
  }
}

/** Changing type keeps the query where it still makes sense; text drops it. */
export function changeType(config: DashboardConfig, id: string, type: WidgetType): DashboardConfig {
  return {
    ...config,
    widgets: config.widgets.map((w) => {
      if (w.id !== id) return w
      if (type === 'text') return { id: w.id, type, title: w.title, layout: w.layout, text: w.text ?? '', style: w.style }
      const query = w.query ?? defaultQuery(type)
      const next: DashboardWidget = { ...w, type, query }
      delete next.text
      return next
    }),
  }
}

export function removeWidget(config: DashboardConfig, id: string): DashboardConfig {
  return { ...config, widgets: config.widgets.filter((w) => w.id !== id) }
}

export function duplicateWidget(config: DashboardConfig, id: string): { config: DashboardConfig; id: string | null } {
  const source = config.widgets.find((w) => w.id === id)
  if (!source) return { config, id: null }
  const copy: DashboardWidget = {
    ...structuredClone(source),
    id: newWidgetId(),
    layout: { ...source.layout, y: nextFreeRow(config.widgets) },
  }
  return { config: { ...config, widgets: [...config.widgets, copy] }, id: copy.id }
}

/** Moves a widget to `toIndex` in reading order, then re-flows the grid in that order. */
export function moveWidget(config: DashboardConfig, id: string, toIndex: number): DashboardConfig {
  const ordered = readingOrder(config.widgets)
  const from = ordered.findIndex((w) => w.id === id)
  if (from === -1 || toIndex < 0 || toIndex >= ordered.length || from === toIndex) return config
  const [moved] = ordered.splice(from, 1)
  ordered.splice(toIndex, 0, moved)
  return { ...config, widgets: flowLayout(ordered, config.columns) }
}

/** Sets x/w/h, keeping the widget inside the grid (x + w <= columns). */
export function resizeWidget(
  config: DashboardConfig,
  id: string,
  change: Partial<{ x: number; w: number; h: number }>,
): DashboardConfig {
  return {
    ...config,
    widgets: config.widgets.map((widget) => {
      if (widget.id !== id) return widget
      const w = Math.min(config.columns, Math.max(1, change.w ?? widget.layout.w))
      const x = Math.min(config.columns - w, Math.max(0, change.x ?? widget.layout.x))
      const h = Math.min(12, Math.max(1, change.h ?? widget.layout.h))
      return { ...widget, layout: { ...widget.layout, x, w, h } }
    }),
  }
}

/**
 * "Auto" placement: the first spot, scanning rows from the top and columns from the left,
 * where the widget fits at its current size without overlapping any other widget. Returns
 * the position (it may also move the widget up into a gap), or null if it isn't found.
 */
export function autoSpot(config: DashboardConfig, id: string): { x: number; y: number } | null {
  const widget = config.widgets.find((w) => w.id === id)
  if (!widget) return null
  const { w, h } = widget.layout
  const others = config.widgets.filter((o) => o.id !== id).map((o) => o.layout)
  const overlaps = (x: number, y: number) =>
    others.some((o) => x < o.x + o.w && o.x < x + w && y < o.y + o.h && o.y < y + h)
  for (let y = 0; y <= 200; y++) {
    for (let x = 0; x + w <= config.columns; x++) if (!overlaps(x, y)) return { x, y }
  }
  return null
}

export function autoPlace(config: DashboardConfig, id: string): DashboardConfig {
  const spot = autoSpot(config, id)
  if (!spot) return config
  return {
    ...config,
    widgets: config.widgets.map((w) => (w.id === id ? { ...w, layout: { ...w.layout, ...spot } } : w)),
  }
}
