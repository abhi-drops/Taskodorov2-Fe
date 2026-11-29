import type { ComponentType } from 'react'
import type { WidgetType } from '../../types/dashboard'
import { AreaChart, BarChart, DonutChart, HeatmapWidget, LineChart, PieChart } from './charts'
import { ListWidget, ProgressWidget, StatWidget, TableWidget, TextWidget } from './simpleWidgets'
import type { WidgetProps } from './widgetTypes'

/**
 * Widget type → how it renders. Adding a type is one entry here plus one component,
 * mirroring `APPS` (docs/feat-dashboards.md, "Rendering").
 */
export interface WidgetTypeInfo {
  label: string
  description: string
  component: ComponentType<WidgetProps>
  /** Fold categories past this many into "Other" (charts). */
  foldAfter?: number
  /** Smallest height (px) on the single-column mobile layout. */
  mobileMinHeight: number
  defaultLayout: { w: number; h: number }
}

export const WIDGET_REGISTRY: Record<WidgetType, WidgetTypeInfo> = {
  stat: { label: 'Number', description: 'One big number', component: StatWidget, mobileMinHeight: 110, defaultLayout: { w: 3, h: 2 } },
  bar: { label: 'Bar chart', description: 'Compare categories or time', component: BarChart, foldAfter: 12, mobileMinHeight: 240, defaultLayout: { w: 6, h: 4 } },
  line: { label: 'Line chart', description: 'A trend over time', component: LineChart, mobileMinHeight: 220, defaultLayout: { w: 6, h: 4 } },
  area: { label: 'Area chart', description: 'A filled trend over time', component: AreaChart, mobileMinHeight: 220, defaultLayout: { w: 6, h: 4 } },
  pie: { label: 'Pie chart', description: 'Shares of a whole', component: PieChart, foldAfter: 8, mobileMinHeight: 260, defaultLayout: { w: 4, h: 4 } },
  donut: { label: 'Donut chart', description: 'Shares, with the total inside', component: DonutChart, foldAfter: 8, mobileMinHeight: 260, defaultLayout: { w: 4, h: 4 } },
  progress: { label: 'Progress bars', description: 'How far along each item is', component: ProgressWidget, mobileMinHeight: 140, defaultLayout: { w: 6, h: 3 } },
  table: { label: 'Table', description: 'Rows of label and value', component: TableWidget, mobileMinHeight: 200, defaultLayout: { w: 6, h: 4 } },
  list: { label: 'Top list', description: 'A ranked list', component: ListWidget, mobileMinHeight: 180, defaultLayout: { w: 4, h: 4 } },
  heatmap: { label: 'Calendar heatmap', description: 'Activity per day', component: HeatmapWidget, mobileMinHeight: 170, defaultLayout: { w: 12, h: 2 } },
  text: { label: 'Text', description: 'A note or heading', component: TextWidget, mobileMinHeight: 80, defaultLayout: { w: 6, h: 2 } },
}
