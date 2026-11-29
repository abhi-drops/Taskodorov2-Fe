import type { DashboardWidget } from '../../types/dashboard'
import type { QueryResult } from '../../lib/dashboards/query'

export interface WidgetProps {
  widget: DashboardWidget
  /** Empty for a `text` widget, which has no query. */
  result: QueryResult
}
