import type { DashboardConfig, DashboardWidget } from '../../types/dashboard'

/**
 * Built-in dashboards, shipped in the bundle (not stored, not synced). Picking one copies
 * it with fresh widget ids. They double as the reference examples for the AI guide and as
 * fixtures for `scripts/dashboards-check.ts`.
 */

export interface DashboardPreset {
  id: string
  name: string
  description: string
  config: DashboardConfig
}

type W = Omit<DashboardWidget, 'layout'> & { layout: [number, number, number, number] }

function config(widgets: W[]): DashboardConfig {
  return {
    version: 1,
    columns: 12,
    widgets: widgets.map(({ layout: [x, y, w, h], ...rest }) => ({ ...rest, layout: { x, y, w, h } })),
  }
}

export const DASHBOARD_PRESETS: DashboardPreset[] = [
  {
    id: 'overview',
    name: 'Overview',
    description: 'Totals, completion rate, notes per group and the priority split.',
    config: config([
      { id: 'notes', type: 'stat', title: 'Notes', layout: [0, 0, 3, 2], query: { source: 'notes' } },
      {
        id: 'checked',
        type: 'stat',
        title: 'Checked',
        layout: [3, 0, 3, 2],
        query: { source: 'notes', filters: [{ field: 'completed', op: 'eq', value: true }] },
        style: { color: 'accent4' },
      },
      {
        id: 'rate',
        type: 'stat',
        title: 'Completion rate',
        layout: [6, 0, 3, 2],
        query: { source: 'notes', metric: { agg: 'avg', field: 'completed' } },
        style: { color: 'accent3' },
      },
      { id: 'groups', type: 'stat', title: 'Groups', layout: [9, 0, 3, 2], query: { source: 'groups' }, style: { color: 'accent2' } },
      {
        id: 'per-group',
        type: 'bar',
        title: 'Notes per group',
        layout: [0, 2, 6, 4],
        query: { source: 'notes', groupBy: 'group' },
        style: { showLabels: true },
      },
      {
        id: 'priority',
        type: 'donut',
        title: 'Priority split',
        layout: [6, 2, 6, 4],
        query: { source: 'notes', groupBy: 'priority' },
        style: { showLegend: true },
      },
      {
        id: 'done-by-group',
        type: 'progress',
        title: 'Checked per group',
        layout: [0, 6, 12, 3],
        query: { source: 'notes', groupBy: 'group', metric: { agg: 'avg', field: 'completed' } },
      },
    ]),
  },
  {
    id: 'counters',
    name: 'Counters',
    description: 'How your counter notes are doing against their targets.',
    config: config([
      {
        id: 'count',
        type: 'stat',
        title: 'Counters',
        layout: [0, 0, 4, 2],
        query: { source: 'notes', filters: [{ field: 'type', op: 'eq', value: 'counter' }] },
      },
      {
        id: 'avg-target',
        type: 'stat',
        title: 'Average % of target',
        layout: [4, 0, 4, 2],
        query: {
          source: 'notes',
          filters: [{ field: 'type', op: 'eq', value: 'counter' }],
          metric: { agg: 'avg', field: 'counter.percentToTarget' },
        },
        style: { color: 'accent4' },
      },
      {
        id: 'sum',
        type: 'stat',
        title: 'Total counted',
        layout: [8, 0, 4, 2],
        query: {
          source: 'notes',
          filters: [{ field: 'type', op: 'eq', value: 'counter' }],
          metric: { agg: 'sum', field: 'payload.value' },
        },
        style: { color: 'accent3' },
      },
      {
        id: 'progress',
        type: 'progress',
        title: 'Progress toward targets, by group',
        layout: [0, 2, 12, 3],
        query: {
          source: 'notes',
          filters: [{ field: 'type', op: 'eq', value: 'counter' }],
          groupBy: 'group',
          metric: { agg: 'avg', field: 'counter.percentToTarget' },
        },
      },
      {
        id: 'totals',
        type: 'table',
        title: 'Counted per group',
        layout: [0, 5, 6, 4],
        query: {
          source: 'notes',
          filters: [{ field: 'type', op: 'eq', value: 'counter' }],
          groupBy: 'group',
          metric: { agg: 'sum', field: 'payload.value' },
          sort: { by: 'value', dir: 'desc' },
        },
      },
      {
        id: 'per-group',
        type: 'bar',
        title: 'Counters per group',
        layout: [6, 5, 6, 4],
        query: { source: 'notes', filters: [{ field: 'type', op: 'eq', value: 'counter' }], groupBy: 'group' },
        style: { palette: 'ocean' },
      },
    ]),
  },
  {
    id: 'activity',
    name: 'Activity',
    description: 'Notes created and checked over time, moves, and your busiest days.',
    config: config([
      {
        id: 'created',
        type: 'area',
        title: 'Notes created, last 30 days',
        layout: [0, 0, 12, 4],
        query: {
          source: 'activity',
          filters: [
            { field: 'action', op: 'eq', value: 'created' },
            { field: 'entityType', op: 'eq', value: 'note' },
            { field: 'createdAt', op: 'gt', value: 'now-30d' },
          ],
          groupBy: 'day',
        },
        style: { color: 'accent3' },
      },
      {
        id: 'checks',
        type: 'bar',
        title: 'Checks per week',
        layout: [0, 4, 6, 4],
        query: {
          source: 'activity',
          filters: [
            { field: 'isCheck', op: 'eq', value: true },
            { field: 'createdAt', op: 'gt', value: 'now-12w' },
          ],
          groupBy: 'week',
        },
        style: { color: 'accent4' },
      },
      {
        id: 'moves',
        type: 'line',
        title: 'Moves per day, last 2 weeks',
        layout: [6, 4, 6, 4],
        query: {
          source: 'activity',
          filters: [
            { field: 'action', op: 'eq', value: 'moved' },
            { field: 'createdAt', op: 'gt', value: 'now-14d' },
          ],
          groupBy: 'day',
        },
        style: { color: 'accent2' },
      },
      {
        id: 'calendar',
        type: 'heatmap',
        title: 'Activity calendar',
        layout: [0, 8, 12, 2],
        query: { source: 'activity', filters: [{ field: 'createdAt', op: 'gt', value: 'now-52w' }], groupBy: 'day' },
        style: { palette: 'forest', color: 'accent1' },
      },
      {
        id: 'busiest',
        type: 'list',
        title: 'Busiest days',
        layout: [0, 10, 6, 4],
        query: { source: 'activity', groupBy: 'day', sort: { by: 'value', dir: 'desc' }, limit: 5 },
      },
      {
        id: 'actions',
        type: 'pie',
        title: 'What you did',
        layout: [6, 10, 6, 4],
        query: { source: 'activity', groupBy: 'action' },
        style: { showLegend: true },
      },
    ]),
  },
  {
    id: 'checklists',
    name: 'Checklists',
    description: 'How far along your checklist notes are.',
    config: config([
      {
        id: 'lists',
        type: 'stat',
        title: 'Checklists',
        layout: [0, 0, 3, 2],
        query: { source: 'notes', filters: [{ field: 'type', op: 'eq', value: 'list' }] },
      },
      {
        id: 'avg-done',
        type: 'stat',
        title: 'Average % done',
        layout: [3, 0, 3, 2],
        query: {
          source: 'notes',
          filters: [{ field: 'type', op: 'eq', value: 'list' }],
          metric: { agg: 'avg', field: 'list.percentDone' },
        },
        style: { color: 'accent4' },
      },
      {
        id: 'items-done',
        type: 'stat',
        title: 'Items done',
        layout: [6, 0, 3, 2],
        query: {
          source: 'notes',
          filters: [{ field: 'type', op: 'eq', value: 'list' }],
          metric: { agg: 'sum', field: 'list.doneCount' },
        },
        style: { color: 'accent3' },
      },
      {
        id: 'items-total',
        type: 'stat',
        title: 'Items in total',
        layout: [9, 0, 3, 2],
        query: {
          source: 'notes',
          filters: [{ field: 'type', op: 'eq', value: 'list' }],
          metric: { agg: 'sum', field: 'list.itemCount' },
        },
        style: { color: 'accent2' },
      },
      {
        id: 'progress',
        type: 'progress',
        title: 'Checklist progress by group',
        layout: [0, 2, 7, 4],
        query: {
          source: 'notes',
          filters: [{ field: 'type', op: 'eq', value: 'list' }],
          groupBy: 'group',
          metric: { agg: 'avg', field: 'list.percentDone' },
        },
      },
      {
        id: 'per-group',
        type: 'pie',
        title: 'Checklists by group',
        layout: [7, 2, 5, 4],
        query: { source: 'notes', filters: [{ field: 'type', op: 'eq', value: 'list' }], groupBy: 'group' },
        style: { showLegend: true },
      },
    ]),
  },
]

export const BLANK_CONFIG: DashboardConfig = { version: 1, columns: 12, widgets: [] }

export function newWidgetId(): string {
  return `w-${crypto.randomUUID().slice(0, 8)}`
}

/** A copy of a config with fresh widget ids, so two dashboards never share them. */
export function withFreshIds(config: DashboardConfig): DashboardConfig {
  return { ...config, widgets: config.widgets.map((w) => ({ ...structuredClone(w), id: newWidgetId() })) }
}
