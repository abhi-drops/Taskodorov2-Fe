/**
 * Dashboards (docs/feat-dashboards.md). The config types are copied from the backend's
 * `src/lib/dashboardConfig.ts`; keep the two in step (same convention as
 * `ActivityEventRow` in `types/sync.ts`).
 */

export const WIDGET_TYPES = [
  'stat',
  'bar',
  'line',
  'area',
  'pie',
  'donut',
  'progress',
  'table',
  'list',
  'heatmap',
  'text',
] as const
export const QUERY_SOURCES = ['notes', 'groups', 'activity'] as const
export const FILTER_OPS = ['eq', 'neq', 'gt', 'lt', 'in', 'between'] as const
// `percent` needs no field: matching rows as a share (0-100) of every row in the source.
export const AGGREGATES = ['count', 'sum', 'avg', 'min', 'max', 'percent'] as const
export const GROUP_BY = ['group', 'priority', 'type', 'completed', 'action', 'day', 'week', 'month'] as const
export const PALETTES = ['default', 'ocean', 'sunset', 'forest', 'mono'] as const
export const COLOR_TOKENS = [
  'accent1',
  'accent2',
  'accent3',
  'accent4',
  'accent5',
  'accent6',
  'accent7',
  'accent8',
] as const

export type WidgetType = (typeof WIDGET_TYPES)[number]
export type QuerySource = (typeof QUERY_SOURCES)[number]
export type FilterOp = (typeof FILTER_OPS)[number]
export type Aggregate = (typeof AGGREGATES)[number]
export type GroupBy = (typeof GROUP_BY)[number]
export type Palette = (typeof PALETTES)[number]
export type ColorToken = (typeof COLOR_TOKENS)[number]

export type FilterValue = string | number | boolean | (string | number | boolean)[]

export interface WidgetFilter {
  field: string
  op: FilterOp
  value: FilterValue
}

export interface WidgetQuery {
  source: QuerySource
  filters?: WidgetFilter[] // max 10
  groupBy?: GroupBy
  metric?: { agg: Aggregate; field?: string } // field required unless count
  sort?: { by: 'value' | 'label'; dir: 'asc' | 'desc' }
  limit?: number // 1-100
}

export interface WidgetLayout {
  x: number // 0-11
  y: number
  w: number // 1-12, x + w <= columns
  h: number // 1-12
}

export interface WidgetStyle {
  palette?: Palette
  color?: ColorToken
  showLegend?: boolean
  showLabels?: boolean
}

export interface DashboardWidget {
  id: string // unique within the dashboard, <= 64 chars
  type: WidgetType
  title: string // <= 200 chars
  layout: WidgetLayout
  query?: WidgetQuery // required for every type except 'text'
  style?: WidgetStyle
  text?: string // body of a 'text' widget, <= 2000 chars
}

export interface DashboardConfig {
  version: 1
  columns: number // 1-12, normally 12
  widgets: DashboardWidget[] // max 40
}

/**
 * A stored dashboard. `config` is stored and synced verbatim, so despite its type it is
 * only trusted after `validateDashboardConfig` (`lib/dashboards/validate.ts`), which runs
 * whenever one is displayed. A config that isn't even JSON is kept as `{}`, which fails
 * validation and shows the "can't be displayed" state.
 */
export interface Dashboard {
  id: string
  workspaceId: string
  name: string
  position: number
  config: DashboardConfig
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}
