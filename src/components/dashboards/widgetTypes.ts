import type { DashboardWidget } from '../../types/dashboard'
import type { QueryResult } from '../../lib/dashboards/query'

export interface WidgetProps {
  widget: DashboardWidget
  /** Empty for a `text` widget, which has no query. */
  result: QueryResult
  /** Stat cards: the same total over things created in the last 7 days, when it applies. */
  thisWeek?: number
  /** Stat cards without a pinned colour: their position among the stat cards, for the
   *  automatic yellow → coral → blue → green cycle. */
  colorIndex?: number
}
