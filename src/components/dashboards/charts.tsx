import { addDays, format, startOfDay, startOfWeek } from 'date-fns'
import { formatValue } from '../../lib/dashboards/query'
import { seriesColor } from '../../lib/dashboards/palette'
import { useElementSize } from '../../lib/layout/useElementSize'
import { ChartLegend, SrDataTable } from './chartParts'
import { chartSummary, niceTicks } from '../../lib/dashboards/chartMath'
import type { WidgetProps } from './widgetTypes'

// Hand-rolled SVG charts (no chart library: the bundle ships offline, see
// docs/feat-dashboards.md). Each chart draws at its measured pixel size so text never
// scales, outlines its marks in the `line` colour like the board's chips, and carries a
// text equivalent (aria-label + a visually hidden table).

const AXIS_TEXT = 'fill-current text-muted'
const STROKE = 'var(--color-line)'

function EmptyChart() {
  return <p className="absolute inset-0 flex items-center justify-center text-sm text-muted">No data yet</p>
}

export function BarChart({ widget, result }: WidgetProps) {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>()
  const rows = result.rows
  const showLegend = widget.style?.showLegend ?? false
  const showLabels = widget.style?.showLabels ?? false
  // Long category lists read better as horizontal bars.
  const horizontal = !result.timeSeries && rows.length > 6
  const uniform = result.timeSeries || !!widget.style?.color
  const color = (i: number) => seriesColor(widget.style, uniform ? 0 : i, uniform)

  let chart = null
  if (width > 0 && height > 0 && rows.length > 0) {
    const ticks = niceTicks(Math.max(...rows.map((r) => r.value)))
    const max = ticks[ticks.length - 1]
    if (horizontal) {
      const labelW = Math.min(120, width * 0.35)
      const valueW = showLabels ? 36 : 8
      const band = height / rows.length
      const barH = Math.max(4, Math.min(22, band * 0.7))
      chart = (
        <svg width={width} height={height} role="img" aria-label={chartSummary(widget.title, result)} className="absolute left-0 top-0">
          {rows.map((row, i) => {
            const w = ((width - labelW - valueW) * row.value) / max
            const y = i * band + (band - barH) / 2
            return (
              <g key={row.key}>
                <title>{`${row.label}: ${formatValue(row.value, result.format)}`}</title>
                <text x={labelW - 6} y={y + barH / 2} dy="0.35em" textAnchor="end" fontSize={11} className={AXIS_TEXT}>
                  {row.label.length > 18 ? `${row.label.slice(0, 17)}…` : row.label}
                </text>
                <rect x={labelW} y={y} width={Math.max(w, 1)} height={barH} fill={color(i)} stroke={STROKE} strokeWidth={1.5} />
                {showLabels && (
                  <text x={labelW + w + 4} y={y + barH / 2} dy="0.35em" fontSize={11} className="fill-current text-fg">
                    {formatValue(row.value, result.format)}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      )
    } else {
      const left = 32
      const bottom = 22
      const top = showLabels ? 16 : 6
      const plotW = width - left - 4
      const plotH = height - bottom - top
      const band = plotW / rows.length
      const barW = Math.max(2, Math.min(48, band * 0.7))
      const labelEvery = Math.ceil(rows.length / Math.max(1, Math.floor(plotW / 56)))
      chart = (
        <svg width={width} height={height} role="img" aria-label={chartSummary(widget.title, result)} className="absolute left-0 top-0">
          {ticks.map((t) => {
            const y = top + plotH - (plotH * t) / max
            return (
              <g key={t}>
                <line x1={left} x2={width - 4} y1={y} y2={y} stroke="var(--color-hairline)" />
                <text x={left - 4} y={y} dy="0.35em" textAnchor="end" fontSize={10} className={AXIS_TEXT}>
                  {formatValue(t, result.format)}
                </text>
              </g>
            )
          })}
          {rows.map((row, i) => {
            const h = (plotH * row.value) / max
            const x = left + i * band + (band - barW) / 2
            return (
              <g key={row.key}>
                <title>{`${row.label}: ${formatValue(row.value, result.format)}`}</title>
                {row.value > 0 && (
                  <rect x={x} y={top + plotH - h} width={barW} height={h} fill={color(i)} stroke={STROKE} strokeWidth={1.5} />
                )}
                {showLabels && (
                  <text x={x + barW / 2} y={top + plotH - h - 4} textAnchor="middle" fontSize={10} className="fill-current text-fg">
                    {formatValue(row.value, result.format)}
                  </text>
                )}
                {i % labelEvery === 0 && (
                  <text x={x + barW / 2} y={height - 6} textAnchor="middle" fontSize={10} className={AXIS_TEXT}>
                    {row.label.length > 10 ? `${row.label.slice(0, 9)}…` : row.label}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      )
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div ref={ref} className="relative min-h-0 flex-1">
        {rows.length === 0 ? <EmptyChart /> : chart}
      </div>
      {showLegend && !uniform && rows.length > 0 && (
        <ChartLegend items={rows.map((r, i) => ({ key: r.key, label: r.label, color: color(i) }))} />
      )}
      <SrDataTable title={widget.title} result={result} />
    </div>
  )
}

export function LineChart({ widget, result, area = false }: WidgetProps & { area?: boolean }) {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>()
  const rows = result.rows
  const color = seriesColor(widget.style, 0, true)
  const showLabels = widget.style?.showLabels ?? false

  let chart = null
  if (width > 0 && height > 0 && rows.length > 0) {
    const ticks = niceTicks(Math.max(...rows.map((r) => r.value)))
    const max = ticks[ticks.length - 1]
    const left = 32
    const bottom = 22
    const top = 10
    const plotW = width - left - 10
    const plotH = height - bottom - top
    const step = rows.length > 1 ? plotW / (rows.length - 1) : 0
    const points = rows.map((row, i) => ({
      row,
      x: left + (rows.length > 1 ? i * step : plotW / 2),
      y: top + plotH - (plotH * row.value) / max,
    }))
    const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ')
    const labelEvery = Math.ceil(rows.length / Math.max(1, Math.floor(plotW / 56)))
    chart = (
      <svg width={width} height={height} role="img" aria-label={chartSummary(widget.title, result)} className="absolute left-0 top-0">
        {ticks.map((t) => {
          const y = top + plotH - (plotH * t) / max
          return (
            <g key={t}>
              <line x1={left} x2={width - 10} y1={y} y2={y} stroke="var(--color-hairline)" />
              <text x={left - 4} y={y} dy="0.35em" textAnchor="end" fontSize={10} className={AXIS_TEXT}>
                {formatValue(t, result.format)}
              </text>
            </g>
          )
        })}
        {area && (
          <path
            d={`${path} L${points[points.length - 1].x},${top + plotH} L${points[0].x},${top + plotH} Z`}
            fill={color}
            fillOpacity={0.45}
          />
        )}
        <path d={path} fill="none" stroke={STROKE} strokeWidth={4} strokeLinejoin="round" />
        <path d={path} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
        {points.map((p, i) => (
          <g key={p.row.key}>
            <title>{`${p.row.label}: ${formatValue(p.row.value, result.format)}`}</title>
            {/* An invisible wide hit area per point, so the tooltip is easy to reach. */}
            <rect x={p.x - Math.max(step, 8) / 2} y={top} width={Math.max(step, 8)} height={plotH} fill="transparent" />
            {rows.length <= 40 && <rect x={p.x - 3} y={p.y - 3} width={6} height={6} fill={color} stroke={STROKE} strokeWidth={1.5} />}
            {showLabels && rows.length <= 20 && (
              <text x={p.x} y={p.y - 7} textAnchor="middle" fontSize={10} className="fill-current text-fg">
                {formatValue(p.row.value, result.format)}
              </text>
            )}
            {i % labelEvery === 0 && (
              <text x={p.x} y={height - 6} textAnchor="middle" fontSize={10} className={AXIS_TEXT}>
                {p.row.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={ref} className="relative min-h-0 flex-1">
        {rows.length === 0 ? <EmptyChart /> : chart}
      </div>
      <SrDataTable title={widget.title} result={result} />
    </div>
  )
}

function arcPath(cx: number, cy: number, r: number, inner: number, start: number, end: number): string {
  // A full circle can't be one arc: two half arcs, as one path (no seam between them).
  if (end - start >= Math.PI * 2 - 1e-6) {
    const ring = (radius: number, sweep: 0 | 1) =>
      `M${cx},${cy - radius} A${radius},${radius} 0 1 ${sweep} ${cx},${cy + radius} A${radius},${radius} 0 1 ${sweep} ${cx},${cy - radius} Z`
    return inner > 0 ? `${ring(r, 1)} ${ring(inner, 0)}` : ring(r, 1)
  }
  const large = end - start > Math.PI ? 1 : 0
  const p = (radius: number, a: number) => `${cx + radius * Math.sin(a)},${cy - radius * Math.cos(a)}`
  if (inner <= 0) return `M${cx},${cy} L${p(r, start)} A${r},${r} 0 ${large} 1 ${p(r, end)} Z`
  return `M${p(r, start)} A${r},${r} 0 ${large} 1 ${p(r, end)} L${p(inner, end)} A${inner},${inner} 0 ${large} 0 ${p(inner, start)} Z`
}

export function PieChart({ widget, result, donut = false }: WidgetProps & { donut?: boolean }) {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>()
  // Where the legend goes is decided from the whole widget body, not the chart box: moving
  // the legend resizes the chart box, so deciding from it flipped back and forth forever
  // at some aspect ratios (the chart visibly jumped between the two layouts).
  const [outerRef, outer] = useElementSize<HTMLDivElement>()
  const rows = result.rows.filter((r) => r.value > 0)
  const sum = rows.reduce((a, r) => a + r.value, 0)
  const showLegend = widget.style?.showLegend ?? true
  const showLabels = widget.style?.showLabels ?? false
  const color = (i: number) => seriesColor(widget.style, i)
  const side = outer.width > outer.height * 1.4

  let chart = null
  if (width > 0 && height > 0 && sum > 0) {
    const size = Math.min(width, height)
    const r = size / 2 - 3
    const inner = donut ? r * 0.58 : 0
    // Each slice's start and end angle, clockwise from 12 o'clock.
    const slices = rows.reduce<{ start: number; end: number }[]>((acc, row) => {
      const start = acc.length ? acc[acc.length - 1].end : 0
      return [...acc, { start, end: start + (row.value / sum) * Math.PI * 2 }]
    }, [])
    chart = (
      <svg
        width={size}
        height={size}
        role="img"
        aria-label={chartSummary(widget.title, result)}
        className="absolute"
        style={{ left: (width - size) / 2, top: (height - size) / 2 }}
      >
        {rows.map((row, i) => {
          const { start, end } = slices[i]
          const mid = (start + end) / 2
          const lr = donut ? (r + inner) / 2 : r * 0.62
          return (
            <g key={row.key}>
              <title>{`${row.label}: ${formatValue(row.value, result.format)} (${Math.round((row.value / sum) * 100)}%)`}</title>
              <path d={arcPath(size / 2, size / 2, r, inner, start, end)} fill={color(i)} stroke={STROKE} strokeWidth={1.5} />
              {showLabels && end - start > 0.35 && (
                <text
                  x={size / 2 + lr * Math.sin(mid)}
                  y={size / 2 - lr * Math.cos(mid)}
                  dy="0.35em"
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={600}
                  fill="#000"
                >
                  {Math.round((row.value / sum) * 100)}%
                </text>
              )}
            </g>
          )
        })}
        {donut && (
          <text x={size / 2} y={size / 2} dy="0.35em" textAnchor="middle" className="fill-current font-display text-fg" fontSize={Math.max(14, r / 3)} fontWeight={700}>
            {formatValue(result.total, result.format)}
          </text>
        )}
      </svg>
    )
  }

  return (
    <div ref={outerRef} className={`flex min-h-0 flex-1 gap-3 ${side ? 'flex-row items-center' : 'flex-col'}`}>
      {/* The svg is absolutely placed, so its size can never feed back into this box's. */}
      <div ref={ref} className={`relative flex min-w-0 flex-1 items-center justify-center ${side ? 'self-stretch' : 'min-h-0'}`}>
        {sum === 0 ? <EmptyChart /> : chart}
      </div>
      {showLegend && sum > 0 && (
        <div className={side ? 'max-w-[45%] shrink-0' : ''}>
          <ChartLegend
            items={rows.map((r, i) => ({ key: r.key, label: r.label, color: color(i), value: formatValue(r.value, result.format) }))}
          />
        </div>
      )}
      <SrDataTable title={widget.title} result={result} />
    </div>
  )
}

/** A calendar grid of days (weeks as columns, Sunday on top), shaded by each day's value. */
export function HeatmapWidget({ widget, result }: WidgetProps) {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>()
  if (widget.query?.groupBy !== 'day') {
    return <p className="m-auto text-center text-sm text-muted">A heatmap needs “group by day”.</p>
  }
  const values = new Map(result.rows.map((r) => [r.key, r.value]))
  const max = Math.max(1, ...result.rows.map((r) => r.value))
  const color = seriesColor(widget.style, 0, true)
  const gap = 2
  const left = 22
  const top = 14
  const cell = Math.max(6, Math.min(16, Math.floor((height - top) / 7) - gap))
  const weeks = Math.max(1, Math.floor((width - left) / (cell + gap)))
  const end = startOfDay(new Date())
  const firstWeek = addDays(startOfWeek(end, { weekStartsOn: 0 }), -7 * (weeks - 1))

  const cells = []
  const months = []
  for (let w = 0; w < weeks; w++) {
    const weekStart = addDays(firstWeek, w * 7)
    if (w === 0 || weekStart.getDate() <= 7) {
      months.push(
        <text key={`m${w}`} x={left + w * (cell + gap)} y={10} fontSize={10} className={AXIS_TEXT}>
          {format(weekStart, 'MMM')}
        </text>,
      )
    }
    for (let d = 0; d < 7; d++) {
      const day = addDays(weekStart, d)
      if (day > end) continue
      const key = format(day, 'yyyy-MM-dd')
      const value = values.get(key) ?? 0
      const level = value === 0 ? 0 : Math.ceil((value / max) * 4)
      cells.push(
        <rect
          key={key}
          x={left + w * (cell + gap)}
          y={top + d * (cell + gap)}
          width={cell}
          height={cell}
          fill={level === 0 ? 'var(--color-hairline)' : `color-mix(in srgb, ${color} ${25 + level * 18.75}%, transparent)`}
          stroke={level === 0 ? 'none' : STROKE}
          strokeWidth={level === 0 ? 0 : 1}
        >
          <title>{`${format(day, 'EEE, MMM d')}: ${formatValue(value, result.format)}`}</title>
        </rect>,
      )
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={ref} className="relative min-h-0 flex-1 overflow-hidden">
        {width > 0 && (
          <svg width={width} height={top + 7 * (cell + gap)} role="img" aria-label={chartSummary(widget.title, result)} className="absolute left-0 top-0">
            {months}
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((label, d) =>
              d % 2 === 1 ? (
                <text key={d} x={0} y={top + d * (cell + gap) + cell / 2} dy="0.35em" fontSize={9} className={AXIS_TEXT}>
                  {label}
                </text>
              ) : null,
            )}
            {cells}
          </svg>
        )}
      </div>
      <SrDataTable title={widget.title} result={result} />
    </div>
  )
}

export function AreaChart(props: WidgetProps) {
  return <LineChart {...props} area />
}

export function DonutChart(props: WidgetProps) {
  return <PieChart {...props} donut />
}
