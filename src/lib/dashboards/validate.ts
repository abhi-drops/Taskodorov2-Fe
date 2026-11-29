import {
  AGGREGATES,
  COLOR_TOKENS,
  FILTER_OPS,
  GROUP_BY,
  PALETTES,
  QUERY_SOURCES,
  WIDGET_TYPES,
  type DashboardConfig,
} from '../../types/dashboard'

// Port of the backend's `src/lib/dashboardConfig.ts` validator: same rules, same messages.
// The backend only shape-checks configs during sync, so this runs on every config the app
// loads (local DB, sync pull, AI response, imported JSON) before it is rendered.

export const DASHBOARD_CONFIG_VERSION = 1
export const MAX_COLUMNS = 12
export const MAX_WIDGETS = 40
export const MAX_FILTERS = 10
export const MAX_STRING = 200
export const MAX_TEXT_BODY = 2000
export const MAX_IN_VALUES = 50
export const MAX_LIMIT = 100
export const MAX_GRID_ROWS = 200
const MAX_ERRORS = 10

export type ValidationResult = { ok: true; config: DashboardConfig } | { ok: false; errors: string[] }

const FIELD_NAME = /^[A-Za-z][A-Za-z0-9_.]{0,63}$/

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function isOneOf(v: unknown, allowed: readonly string[]): boolean {
  return typeof v === 'string' && allowed.includes(v)
}

function isInt(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
}

function isScalar(v: unknown): v is string | number | boolean {
  return (
    (typeof v === 'string' && v.length <= MAX_STRING) ||
    (typeof v === 'number' && Number.isFinite(v)) ||
    typeof v === 'boolean'
  )
}

function validateWidget(w: unknown, i: number, columns: number, err: (m: string) => void) {
  const at = `widgets[${i}]`
  if (!isObj(w)) return err(`${at} must be an object`)

  if (typeof w.id !== 'string' || w.id.length === 0 || w.id.length > 64) err(`${at}.id must be a string of 1-64 chars`)
  if (!isOneOf(w.type, WIDGET_TYPES)) err(`${at}.type must be one of ${WIDGET_TYPES.join('|')}`)
  if (typeof w.title !== 'string' || w.title.length > MAX_STRING) err(`${at}.title must be a string up to ${MAX_STRING} chars`)

  const l = w.layout
  if (!isObj(l)) {
    err(`${at}.layout must be an object {x,y,w,h}`)
  } else {
    if (!isInt(l.x, 0, columns - 1)) err(`${at}.layout.x must be an integer 0-${columns - 1}`)
    if (!isInt(l.y, 0, MAX_GRID_ROWS)) err(`${at}.layout.y must be an integer 0-${MAX_GRID_ROWS}`)
    if (!isInt(l.w, 1, columns)) err(`${at}.layout.w must be an integer 1-${columns}`)
    if (!isInt(l.h, 1, 12)) err(`${at}.layout.h must be an integer 1-12`)
    else if (isInt(l.x, 0, columns) && isInt(l.w, 1, columns) && l.x + l.w > columns)
      err(`${at}.layout.x + w must be <= ${columns}`)
  }

  if (w.type === 'text') {
    if (w.text !== undefined && (typeof w.text !== 'string' || w.text.length > MAX_TEXT_BODY))
      err(`${at}.text must be a string up to ${MAX_TEXT_BODY} chars`)
  } else if (w.query === undefined) {
    err(`${at}.query is required for non-text widgets`)
  }

  if (w.query !== undefined) validateQuery(w.query, at, err)

  if (w.style !== undefined) {
    const s = w.style
    if (!isObj(s)) return err(`${at}.style must be an object`)
    if (s.palette !== undefined && !isOneOf(s.palette, PALETTES)) err(`${at}.style.palette must be one of ${PALETTES.join('|')}`)
    if (s.color !== undefined && !isOneOf(s.color, COLOR_TOKENS))
      err(`${at}.style.color must be a palette token ${COLOR_TOKENS.join('|')} (never a hex value)`)
    if (s.showLegend !== undefined && typeof s.showLegend !== 'boolean') err(`${at}.style.showLegend must be a boolean`)
    if (s.showLabels !== undefined && typeof s.showLabels !== 'boolean') err(`${at}.style.showLabels must be a boolean`)
  }
}

function validateQuery(q: unknown, at: string, err: (m: string) => void) {
  const p = `${at}.query`
  if (!isObj(q)) return err(`${p} must be an object`)
  if (!isOneOf(q.source, QUERY_SOURCES)) err(`${p}.source must be one of ${QUERY_SOURCES.join('|')}`)

  if (q.filters !== undefined) {
    if (!Array.isArray(q.filters) || q.filters.length > MAX_FILTERS) {
      err(`${p}.filters must be an array of up to ${MAX_FILTERS}`)
    } else {
      q.filters.forEach((f, j) => {
        if (!isObj(f)) return err(`${p}.filters[${j}] must be an object`)
        if (typeof f.field !== 'string' || !FIELD_NAME.test(f.field)) err(`${p}.filters[${j}].field is not a valid field name`)
        if (!isOneOf(f.op, FILTER_OPS)) err(`${p}.filters[${j}].op must be one of ${FILTER_OPS.join('|')}`)
        const okValue = Array.isArray(f.value)
          ? f.value.length <= MAX_IN_VALUES && f.value.every(isScalar)
          : isScalar(f.value)
        if (!okValue) err(`${p}.filters[${j}].value must be a string/number/boolean or an array of them`)
        if (f.op === 'between' && !(Array.isArray(f.value) && f.value.length === 2))
          err(`${p}.filters[${j}].value must be [from,to] for op between`)
        if (f.op === 'in' && !Array.isArray(f.value)) err(`${p}.filters[${j}].value must be an array for op in`)
      })
    }
  }

  if (q.groupBy !== undefined && !isOneOf(q.groupBy, GROUP_BY)) err(`${p}.groupBy must be one of ${GROUP_BY.join('|')}`)

  if (q.metric !== undefined) {
    const m = q.metric
    if (!isObj(m)) {
      err(`${p}.metric must be an object`)
    } else {
      if (!isOneOf(m.agg, AGGREGATES)) err(`${p}.metric.agg must be one of ${AGGREGATES.join('|')}`)
      if (m.field !== undefined && (typeof m.field !== 'string' || !FIELD_NAME.test(m.field)))
        err(`${p}.metric.field is not a valid field name`)
      if (isOneOf(m.agg, ['sum', 'avg', 'min', 'max']) && m.field === undefined)
        err(`${p}.metric.field is required for ${String(m.agg)}`)
    }
  }

  if (q.sort !== undefined) {
    const s = q.sort
    if (!isObj(s) || !isOneOf(s.by, ['value', 'label']) || !isOneOf(s.dir, ['asc', 'desc']))
      err(`${p}.sort must be {by:'value'|'label', dir:'asc'|'desc'}`)
  }

  if (q.limit !== undefined && !isInt(q.limit, 1, MAX_LIMIT)) err(`${p}.limit must be an integer 1-${MAX_LIMIT}`)
}

export function validateDashboardConfig(raw: unknown): ValidationResult {
  const errors: string[] = []
  const err = (m: string) => {
    if (errors.length < MAX_ERRORS) errors.push(m)
  }

  if (!isObj(raw)) return { ok: false, errors: ['config must be an object'] }
  if (raw.version !== DASHBOARD_CONFIG_VERSION) err(`version must be ${DASHBOARD_CONFIG_VERSION}`)
  if (!isInt(raw.columns, 1, MAX_COLUMNS)) err(`columns must be an integer 1-${MAX_COLUMNS}`)

  const columns = isInt(raw.columns, 1, MAX_COLUMNS) ? raw.columns : MAX_COLUMNS
  if (!Array.isArray(raw.widgets) || raw.widgets.length > MAX_WIDGETS) {
    err(`widgets must be an array of up to ${MAX_WIDGETS}`)
  } else {
    const seen = new Set<string>()
    raw.widgets.forEach((w, i) => {
      validateWidget(w, i, columns, err)
      if (isObj(w) && typeof w.id === 'string') {
        if (seen.has(w.id)) err(`widgets[${i}].id "${w.id}" is duplicated`)
        seen.add(w.id)
      }
    })
  }

  return errors.length === 0 ? { ok: true, config: raw as unknown as DashboardConfig } : { ok: false, errors }
}

/** The widget index an error message is about (`widgets[3].query…` → 3), if any. */
export function errorWidgetIndex(message: string): number | null {
  const match = /^widgets\[(\d+)\]/.exec(message)
  return match ? Number(match[1]) : null
}
