import { Select, type SelectOption } from '../ui/Select'
import { AnimatedIcon } from '../ui/AnimatedIcon'
import { CloseIcon, DuplicateIcon, MinusIcon, PlusIcon, TrashIcon } from '../ui/icons'
import { FIELD_INPUT, FIELD_LABEL } from '../ui/dialogStyles'
import { DANGER_CHIP, CHIP } from '../SidebarPanelLayout'
import { WIDGET_REGISTRY } from './widgetRegistry'
import {
  AGGREGATES,
  COLOR_TOKENS,
  PALETTES,
  QUERY_SOURCES,
  WIDGET_TYPES,
  type Aggregate,
  type ColorToken,
  type DashboardConfig,
  type DashboardWidget,
  type FilterOp,
  type FilterValue,
  type GroupBy,
  type Palette,
  type QuerySource,
  type WidgetFilter,
  type WidgetQuery,
  type WidgetType,
} from '../../types/dashboard'
import { categoryValues, fieldsFor, findField, metricFields, type DashboardData, type FieldContext, type FieldDef } from '../../lib/dashboards/fields'
import { PALETTE_LABELS, tokenColor } from '../../lib/dashboards/palette'
import { MAX_FILTERS } from '../../lib/dashboards/validate'

const SOURCE_LABELS: Record<QuerySource, string> = { notes: 'Notes', groups: 'Groups', activity: 'Activity history' }
const AGG_LABELS: Record<Aggregate, string> = { count: 'Count', sum: 'Total of', avg: 'Average of', min: 'Lowest', max: 'Highest', percent: '% of all' }
const OP_LABELS: Record<FilterOp, string> = { eq: 'is', neq: 'is not', in: 'is one of', gt: 'more than / after', lt: 'less than / before', between: 'between' }

/** Group-bys that make sense for each source (the engine rejects the rest). */
const GROUP_BY_OPTIONS: Record<QuerySource, { value: GroupBy; label: string }[]> = {
  notes: [
    { value: 'group', label: 'Group' },
    { value: 'priority', label: 'Priority' },
    { value: 'type', label: 'Note type' },
    { value: 'completed', label: 'Checked or open' },
    { value: 'day', label: 'Day created' },
    { value: 'week', label: 'Week created' },
    { value: 'month', label: 'Month created' },
  ],
  groups: [
    { value: 'group', label: 'Group' },
    { value: 'month', label: 'Month created' },
  ],
  activity: [
    { value: 'action', label: 'Action' },
    { value: 'type', label: 'Note or group' },
    { value: 'group', label: 'Group' },
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' },
  ],
}

const DATE_PRESETS = [
  { value: 'now-1d', label: 'A day ago' },
  { value: 'now-7d', label: '7 days ago' },
  { value: 'now-30d', label: '30 days ago' },
  { value: 'now-12w', label: '12 weeks ago' },
  { value: 'now-6m', label: '6 months ago' },
  { value: 'now-52w', label: 'A year ago' },
]

const SORT_OPTIONS = [
  { value: 'none', label: 'Default order' },
  { value: 'value-desc', label: 'Value, highest first' },
  { value: 'value-asc', label: 'Value, lowest first' },
  { value: 'label-asc', label: 'Label, A to Z' },
  { value: 'label-desc', label: 'Label, Z to A' },
]

function opsFor(field: FieldDef | undefined): FilterOp[] {
  if (!field) return ['eq']
  if (field.kind === 'boolean') return ['eq', 'neq']
  if (field.kind === 'category' || field.kind === 'text') return ['eq', 'neq', 'in']
  return ['gt', 'lt', 'between', 'eq']
}

function defaultValue(field: FieldDef | undefined, op: FilterOp, values: string[]): FilterValue {
  if (!field) return ''
  if (field.kind === 'boolean') return true
  if (field.kind === 'date') return op === 'between' ? ['now-30d', 'now'] : 'now-30d'
  if (field.kind === 'number') return op === 'between' ? [0, 10] : 0
  if (op === 'in') return values.slice(0, 1)
  return values[0] ?? ''
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const button = 'flex h-7 w-7 items-center justify-center border-2 border-ink bg-white text-ink shadow-card disabled:opacity-40'
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium text-body">{label}</span>
      <div className="flex items-center gap-1.5">
        <button type="button" aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} className={button}>
          <AnimatedIcon icon={MinusIcon} size={14} />
        </button>
        <span className="w-6 text-center text-sm font-medium text-fg" aria-live="polite">
          {value}
        </span>
        <button type="button" aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)} className={button}>
          <AnimatedIcon icon={PlusIcon} size={14} />
        </button>
      </div>
    </div>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-fg">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-accent-purple" />
      {label}
    </label>
  )
}

function FilterValueInput({
  field,
  filter,
  values,
  onChange,
}: {
  field: FieldDef | undefined
  filter: WidgetFilter
  values: string[]
  onChange: (value: FilterValue) => void
}) {
  if (!field) return null
  if (field.kind === 'boolean') {
    return (
      <Select
        label="Value"
        value={filter.value === false || filter.value === 'false' ? 'false' : 'true'}
        onChange={(v) => onChange(v === 'true')}
        options={[
          { value: 'true', label: 'Yes' },
          { value: 'false', label: 'No' },
        ]}
      />
    )
  }
  if (field.kind === 'category' && filter.op === 'in') {
    const selected = new Set((Array.isArray(filter.value) ? filter.value : [filter.value]).map(String))
    return (
      <fieldset className="flex flex-col gap-1">
        <legend className={FIELD_LABEL}>Values</legend>
        {values.length === 0 && <span className="text-xs text-muted">No values in this workspace yet.</span>}
        {values.map((v) => (
          <Toggle
            key={v}
            label={v}
            checked={selected.has(v)}
            onChange={(on) => onChange(on ? [...selected, v] : [...selected].filter((s) => s !== v))}
          />
        ))}
      </fieldset>
    )
  }
  if (field.kind === 'category' && values.length > 0) {
    const current = String(filter.value)
    const options = values.includes(current) || current === '' ? values : [current, ...values]
    return <Select label="Value" value={current || values[0]} onChange={onChange} options={options.map((v) => ({ value: v, label: v }))} />
  }
  if (field.kind === 'date') {
    const one = (value: string | number | boolean, set: (v: string) => void, label: string) => {
      const str = String(value)
      const preset = DATE_PRESETS.some((p) => p.value === str) || str === 'now'
      return (
        <div className="flex flex-col gap-1.5">
          <Select
            label={label}
            value={preset ? str : 'custom'}
            onChange={(v) => set(v === 'custom' ? new Date().toISOString().slice(0, 10) : v)}
            options={[{ value: 'now', label: 'Now' }, ...DATE_PRESETS, { value: 'custom', label: 'A specific date…' }]}
          />
          {!preset && (
            <input type="date" aria-label={`${label} date`} value={str.slice(0, 10)} onChange={(e) => set(e.target.value)} className={FIELD_INPUT} />
          )}
        </div>
      )
    }
    if (filter.op === 'between') {
      const [from, to] = Array.isArray(filter.value) ? filter.value : [filter.value, 'now']
      return (
        <div className="grid grid-cols-2 gap-2">
          {one(from, (v) => onChange([v, to]), 'From')}
          {one(to, (v) => onChange([from, v]), 'To')}
        </div>
      )
    }
    return one(Array.isArray(filter.value) ? filter.value[0] : filter.value, onChange, 'Value')
  }
  if (field.kind === 'number' && filter.op === 'between') {
    const [from, to] = Array.isArray(filter.value) ? filter.value : [filter.value, filter.value]
    return (
      <div className="grid grid-cols-2 gap-2">
        <input type="number" aria-label="From" value={Number(from)} onChange={(e) => onChange([Number(e.target.value), to])} className={FIELD_INPUT} />
        <input type="number" aria-label="To" value={Number(to)} onChange={(e) => onChange([from, Number(e.target.value)])} className={FIELD_INPUT} />
      </div>
    )
  }
  return (
    <input
      type={field.kind === 'number' ? 'number' : 'text'}
      aria-label="Value"
      value={Array.isArray(filter.value) ? filter.value.join(', ') : String(filter.value)}
      onChange={(e) => onChange(field.kind === 'number' ? Number(e.target.value) : e.target.value)}
      maxLength={200}
      className={FIELD_INPUT}
    />
  )
}

interface WidgetFormProps {
  widget: DashboardWidget
  config: DashboardConfig
  data: DashboardData | null
  fields: FieldContext | null
  /** Mobile: one column, so only the height can change. */
  heightOnly: boolean
  /** Validation messages about this widget, from the whole config's check. */
  errors: string[]
  onChange: (patch: Partial<DashboardWidget>) => void
  onQueryChange: (patch: Partial<WidgetQuery>) => void
  onTypeChange: (type: WidgetType) => void
  onLayoutChange: (change: Partial<{ x: number; w: number; h: number }>) => void
  onDuplicate: () => void
  onDelete: () => void
}

/**
 * Everything about one widget, driven by the field catalog so it never offers a field or
 * group-by the query engine can't run.
 */
export function WidgetForm({
  widget,
  config,
  data,
  fields,
  heightOnly,
  errors,
  onChange,
  onQueryChange,
  onTypeChange,
  onLayoutChange,
  onDuplicate,
  onDelete,
}: WidgetFormProps) {
  const query = widget.query
  const style = widget.style ?? {}
  const isChart = ['bar', 'line', 'area', 'pie', 'donut'].includes(widget.type)
  const setStyle = (patch: Partial<typeof style>) => {
    const next = { ...style, ...patch }
    for (const key of Object.keys(next) as (keyof typeof next)[]) if (next[key] === undefined) delete next[key]
    onChange({ style: Object.keys(next).length ? next : undefined })
  }

  function updateFilter(index: number, next: WidgetFilter) {
    const filters = [...(query?.filters ?? [])]
    filters[index] = next
    onQueryChange({ filters })
  }

  function valuesFor(field: FieldDef | undefined) {
    return field && data && fields && field.kind === 'category' ? categoryValues(field, data, fields) : []
  }

  const sortValue = query?.sort ? `${query.sort.by}-${query.sort.dir}` : 'none'
  const source = query?.source ?? 'notes'
  const groupByOptions = GROUP_BY_OPTIONS[source]

  return (
    <div className="flex flex-col gap-4 text-left">
      {errors.length > 0 && (
        <ul className="list-disc rounded-card bg-sticky-coral/15 py-2 pl-7 pr-3 text-sm text-sticky-coral">
          {errors.map((e) => (
            <li key={e}>{e.replace(/^widgets\[\d+\]\./, '')}</li>
          ))}
        </ul>
      )}

      <label className="flex flex-col gap-1.5">
        <span className={FIELD_LABEL}>Title</span>
        <input value={widget.title} onChange={(e) => onChange({ title: e.target.value })} maxLength={200} className={FIELD_INPUT} />
      </label>

      <Select<WidgetType>
        label="Type"
        value={widget.type}
        onChange={onTypeChange}
        options={WIDGET_TYPES.map((t) => ({ value: t, label: WIDGET_REGISTRY[t].label }))}
      />

      {widget.type === 'text' ? (
        <label className="flex flex-col gap-1.5">
          <span className={FIELD_LABEL}>Text</span>
          <textarea
            value={widget.text ?? ''}
            onChange={(e) => onChange({ text: e.target.value })}
            maxLength={2000}
            rows={6}
            className={`${FIELD_INPUT} resize-y`}
          />
          <span className="text-xs text-muted"># heading, - list, **bold**, *italic*</span>
        </label>
      ) : (
        query && (
          <>
            <Select<QuerySource>
              label="Data"
              value={source}
              onChange={(next) => {
                const groupBy = query.groupBy && GROUP_BY_OPTIONS[next].some((o) => o.value === query.groupBy) ? query.groupBy : undefined
                onQueryChange({ source: next, filters: undefined, metric: undefined, groupBy })
              }}
              options={QUERY_SOURCES.map((s) => ({ value: s, label: SOURCE_LABELS[s] }))}
            />

            <Select
              label="Split by"
              value={query.groupBy ?? 'none'}
              onChange={(v) => onQueryChange({ groupBy: v === 'none' ? undefined : (v as GroupBy) })}
              options={[{ value: 'none', label: 'Nothing (one total)' }, ...groupByOptions]}
            />

            <div className="grid grid-cols-2 gap-2">
              <Select<Aggregate>
                label="Measure"
                value={query.metric?.agg ?? 'count'}
                onChange={(agg) => {
                  if (agg === 'count') return onQueryChange({ metric: undefined })
                  if (agg === 'percent') return onQueryChange({ metric: { agg } })
                  const field = query.metric?.field && findField(source, query.metric.field) ? query.metric.field : metricFields(source)[0]?.path
                  onQueryChange({ metric: { agg, field } })
                }}
                options={AGGREGATES.map((a) => ({ value: a, label: AGG_LABELS[a] }))}
              />
              {query.metric && query.metric.agg !== 'count' && query.metric.agg !== 'percent' && (
                <Select
                  label="Field"
                  value={query.metric.field ?? 'none'}
                  onChange={(field) => onQueryChange({ metric: { agg: query.metric!.agg, field } })}
                  options={metricFields(source).map((f) => ({ value: f.path, label: f.label }))}
                />
              )}
            </div>

            <div className="flex flex-col gap-2">
              <span className={FIELD_LABEL}>Only include</span>
              {(query.filters ?? []).map((filter, i) => {
                const field = findField(source, filter.field)
                const values = valuesFor(field)
                const fieldOptions: SelectOption[] = fieldsFor(source).map((f) => ({ value: f.path, label: f.label }))
                if (!field) fieldOptions.unshift({ value: filter.field, label: `${filter.field} (not available)` })
                return (
                  <div key={i} className="flex flex-col gap-2 border border-edge bg-panel p-2">
                    <div className="flex items-end gap-2">
                      <div className="min-w-0 flex-1">
                        <Select
                          label="Field"
                          value={filter.field}
                          onChange={(path) => {
                            const next = findField(source, path)
                            const op = opsFor(next)[0]
                            updateFilter(i, { field: path, op, value: defaultValue(next, op, valuesFor(next)) })
                          }}
                          options={fieldOptions}
                        />
                      </div>
                      <button
                        type="button"
                        aria-label="Remove filter"
                        onClick={() => onQueryChange({ filters: query.filters!.filter((_, j) => j !== i) })}
                        className="mb-2 shrink-0 text-fg hover:opacity-70"
                      >
                        <AnimatedIcon icon={CloseIcon} size={16} />
                      </button>
                    </div>
                    <Select<FilterOp>
                      label="Condition"
                      value={opsFor(field).includes(filter.op) ? filter.op : opsFor(field)[0]}
                      onChange={(op) => updateFilter(i, { ...filter, op, value: defaultValue(field, op, values) })}
                      options={opsFor(field).map((op) => ({ value: op, label: OP_LABELS[op] }))}
                    />
                    <FilterValueInput field={field} filter={filter} values={values} onChange={(value) => updateFilter(i, { ...filter, value })} />
                  </div>
                )
              })}
              {(query.filters?.length ?? 0) < MAX_FILTERS && (
                <button
                  type="button"
                  onClick={() => {
                    const field = fieldsFor(source).find((f) => f.kind !== 'text') ?? fieldsFor(source)[0]
                    const op = opsFor(field)[0]
                    onQueryChange({ filters: [...(query.filters ?? []), { field: field.path, op, value: defaultValue(field, op, valuesFor(field)) }] })
                  }}
                  className={`${CHIP} py-2 text-sm font-medium text-ink hover:bg-slate-50`}
                >
                  <AnimatedIcon icon={PlusIcon} size={16} />
                  Add a condition
                </button>
              )}
            </div>

            {query.groupBy && (
              <div className="grid grid-cols-2 gap-2">
                <Select
                  label="Order"
                  value={sortValue}
                  onChange={(v) => {
                    if (v === 'none') return onQueryChange({ sort: undefined })
                    const [by, dir] = v.split('-') as ['value' | 'label', 'asc' | 'desc']
                    onQueryChange({ sort: { by, dir } })
                  }}
                  options={SORT_OPTIONS}
                />
                <label className="flex flex-col gap-1.5">
                  <span className={FIELD_LABEL}>Show at most</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    placeholder="All"
                    value={query.limit ?? ''}
                    onChange={(e) => {
                      const n = Math.round(Number(e.target.value))
                      onQueryChange({ limit: e.target.value === '' || !n ? undefined : Math.min(100, Math.max(1, n)) })
                    }}
                    className={FIELD_INPUT}
                  />
                </label>
              </div>
            )}
          </>
        )
      )}

      {widget.type !== 'text' && (
        <div className="flex flex-col gap-2">
          <Select<Palette>
            label="Colours"
            value={style.palette ?? 'default'}
            onChange={(palette) => setStyle({ palette: palette === 'default' ? undefined : palette })}
            options={PALETTES.map((p) => ({ value: p, label: PALETTE_LABELS[p] }))}
          />
          <div className="flex flex-wrap items-center gap-2 px-1" role="radiogroup" aria-label="Main colour">
            <button
              type="button"
              role="radio"
              aria-checked={!style.color}
              onClick={() => setStyle({ color: undefined })}
              className={`h-7 rounded-card border-2 border-ink px-2 text-xs font-medium text-ink ${!style.color ? 'bg-sticky-yellow' : 'bg-white'}`}
            >
              Auto
            </button>
            {COLOR_TOKENS.map((token: ColorToken, i) => (
              <button
                key={token}
                type="button"
                role="radio"
                aria-checked={style.color === token}
                aria-label={`Colour ${i + 1}`}
                onClick={() => setStyle({ color: token })}
                className={`h-7 w-7 rounded-full border-2 border-ink transition ${style.color === token ? 'ring-2 ring-ink ring-offset-2 ring-offset-paper' : ''}`}
                style={{ background: tokenColor(style.palette ?? 'default', token) }}
              />
            ))}
          </div>
          {isChart && (
            <div className="flex flex-wrap gap-4">
              <Toggle label="Legend" checked={style.showLegend ?? ['pie', 'donut'].includes(widget.type)} onChange={(v) => setStyle({ showLegend: v })} />
              <Toggle label="Values on chart" checked={style.showLabels ?? false} onChange={(v) => setStyle({ showLabels: v })} />
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <span className={FIELD_LABEL}>Size and place</span>
        <div className="flex flex-wrap gap-4">
          {!heightOnly && (
            <>
              <Stepper label="Column" value={widget.layout.x + 1} min={1} max={config.columns - widget.layout.w + 1} onChange={(v) => onLayoutChange({ x: v - 1 })} />
              <Stepper label="Width" value={widget.layout.w} min={1} max={config.columns} onChange={(w) => onLayoutChange({ w })} />
            </>
          )}
          <Stepper label="Height" value={widget.layout.h} min={1} max={12} onChange={(h) => onLayoutChange({ h })} />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <button type="button" onClick={onDuplicate} className={`${CHIP} justify-center font-medium text-ink hover:bg-slate-50`}>
          <AnimatedIcon icon={DuplicateIcon} size={18} />
          Duplicate widget
        </button>
        <button type="button" onClick={onDelete} className={DANGER_CHIP}>
          <AnimatedIcon icon={TrashIcon} size={18} />
          Delete widget
        </button>
      </div>
    </div>
  )
}
