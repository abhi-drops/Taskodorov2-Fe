import type { DashboardWidget } from '../../types/dashboard'

export interface PlacedWidget {
  widget: DashboardWidget
  x: number
  y: number
  w: number
  h: number
}

/** Widgets in reading order: by row, then column. */
export function readingOrder(widgets: DashboardWidget[]): DashboardWidget[] {
  return [...widgets].sort((a, b) => a.layout.y - b.layout.y || a.layout.x - b.layout.x)
}

/**
 * Places widgets on a `columns`-wide grid. At full width each keeps its own spot unless
 * that would overlap one placed before it (a hand-edited or AI-written config can
 * overlap), in which case it moves down to the first free row. On a narrower grid
 * (`scale` 2 = tablet's 6 columns) widths are halved and widgets are packed in reading
 * order into the first spot that fits, since halved x positions would collide.
 */
export function packLayout(widgets: DashboardWidget[], columns: number, scale = 1): PlacedWidget[] {
  const taken: boolean[][] = []
  const free = (x: number, y: number, w: number, h: number) => {
    for (let row = y; row < y + h; row++)
      for (let col = x; col < x + w; col++) if (taken[row]?.[col]) return false
    return true
  }
  // Packed mode never places a widget above the one before it, so reading order holds.
  let floor = 0
  return readingOrder(widgets).map((widget) => {
    const w = Math.min(columns, Math.max(1, Math.ceil(widget.layout.w / scale)))
    const h = widget.layout.h
    let x = Math.min(columns - w, widget.layout.x)
    let y = widget.layout.y
    if (scale === 1) {
      while (!free(x, y, w, h)) y++
    } else {
      search: for (y = floor; ; y++) {
        for (x = 0; x + w <= columns; x++) if (free(x, y, w, h)) break search
      }
      floor = y
    }
    for (let row = y; row < y + h; row++) {
      taken[row] ??= []
      for (let col = x; col < x + w; col++) taken[row][col] = true
    }
    return { widget, x, y, w, h }
  })
}

/**
 * Re-flows widgets after a reorder in the editor: lays them left to right in the given
 * order, wrapping to a new row when the next doesn't fit, keeping each one's size.
 */
export function flowLayout(widgets: DashboardWidget[], columns: number): DashboardWidget[] {
  let x = 0
  let y = 0
  let rowHeight = 0
  return widgets.map((widget) => {
    const w = Math.min(columns, widget.layout.w)
    if (x + w > columns) {
      x = 0
      y += rowHeight
      rowHeight = 0
    }
    const placed = { ...widget, layout: { ...widget.layout, x, y, w } }
    x += w
    rowHeight = Math.max(rowHeight, widget.layout.h)
    return placed
  })
}

/** The first free row below every widget, for a newly added one. */
export function nextFreeRow(widgets: DashboardWidget[]): number {
  return widgets.reduce((max, w) => Math.max(max, w.layout.y + w.layout.h), 0)
}
