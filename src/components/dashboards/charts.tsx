import { useId, type CSSProperties } from 'react'
import { addDays, format, startOfDay, startOfWeek } from 'date-fns'
import { formatValue } from '../../lib/dashboards/query'
import { seriesColor } from '../../lib/dashboards/palette'
import { useElementSize } from '../../lib/layout/useElementSize'
import { ChartLegend, ChartTooltip, PatternDefs, SrDataTable } from './chartParts'
import { patternUrl } from '../../lib/dashboards/patterns'
import { useChartTooltip } from './useChartTooltip'
import { chartSummary, niceTicks } from '../../lib/dashboards/chartMath'
import type { WidgetProps } from './widgetTypes'

// Hand-rolled SVG charts (no chart library: the bundle ships offline, see
// docs/feat-dashboards.md). Each chart draws at its measured pixel size so text never
// scales, outlines its marks in the `line` colour like the board's chips, and carries a
// text equivalent (aria-label + a visually hidden table). Every svg is absolutely placed
// in its measured box, so a drawn chart can never resize the box it was measured from.

const AXIS_TEXT = 'fill-current text-muted'
const STROKE = 'var(--color-line)'
const GRID = { stroke: 'var(--color-hairline)', strokeDasharray: '3 3' }
const TICKS = 3

function EmptyChart() {
  return <p className="absolute inset-0 flex items-center justify-center text-sm text-muted">No data yet</p>
}

/** A short id usable inside `url(#…)` for this chart's patterns. */
function usePatternId() {
  return `pat${useId().replace(/[^a-zA-Z0-9]/g, '')}`
}

/** Staggers a mark's entrance by its position (capped, so long series don't drag). */
function enterDelay(i: number): CSSProperties {
  return { '--enter-delay': `${Math.min(i, 12) * 35}ms` } as CSSProperties
}

/** Text drawn on a fill: a halo in the fill colour hides the pattern under the letters. */
function halo(color: string) {
  return { stroke: color, strokeWidth: 3, paintOrder: 'stroke' as const, strokeLinejoin: 'round' as const }
}

/** A string that changes whenever the data does: keying on it replays an entrance. */
function signature(rows: { key: string; value: number }[]) {
  return rows.map((r) => `${r.key}:${r.value}`).join('|')
}

function shorten(label: string, max: number) {
  return label.length > max ? `${label.slice(0, max - 1)}…` : label
}

export function BarChart({ widget, result }: WidgetProps) {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>()
  const { tip, markProps } = useChartTooltip()
  const pid = usePatternId()
  const rows = result.rows
  const showLegend = widget.style?.showLegend ?? false
  const showLabels = widget.style?.showLabels ?? false
  // Long category lists read better as horizontal bars.
  const horizontal = !result.timeSeries && rows.length > 6
  const uniform = result.timeSeries || !!widget.style?.color
  const color = (i: number) => seriesColor(widget.style, uniform ? 0 : i, uniform)
  const stripes = patternUrl(pid)
  const value = (v: number) => formatValue(v, result.format)

  let chart = null
  if (width > 0 && height > 0 && rows.length > 0) {
    const ticks = niceTicks(Math.max(...rows.map((r) => r.value)), TICKS)
    const max = ticks[ticks.length - 1]
    if (horizontal) {
      const labelW = Math.min(120, width * 0.35)
      const valueW = showLabels ? 40 : 8
      const band = height / rows.length
      const barH = Math.max(4, Math.min(22, band * 0.7))
      chart = (
        <svg width={width} height={height} role="img" aria-label={chartSummary(widget.title, result)} className="absolute left-0 top-0">
          <PatternDefs id={pid} />
          {rows.map((row, i) => {
            const w = ((width - labelW - valueW) * row.value) / max
            const y = i * band + (band - barH) / 2
            return (
              <g key={row.key} className="dash-mark" {...markProps({ x: labelW + w / 2, y, label: row.label, value: value(row.value) })}>
                <rect x={0} y={i * band} width={width} height={band} fill="transparent" />
                <text x={labelW - 8} y={y + barH / 2} dy="0.35em" textAnchor="end" fontSize={11} className={AXIS_TEXT}>
                  {shorten(row.label, 18)}
                </text>
                <g className="dash-lift dash-lift-x">
                  {[color(i), stripes].map((fill, layer) => (
                    <rect
                      key={layer}
                      className="dash-rect-x"
                      x={labelW}
                      y={y}
                      width={Math.max(w, 1)}
                      height={barH}
                      fill={fill}
                      stroke={layer === 0 ? STROKE : 'none'}
                      strokeWidth={1.5}
                      style={{ ...enterDelay(i), width: Math.max(w, 1) }}
                    />
                  ))}
                  {showLabels && (
                    <text
                      x={0}
                      y={y + barH / 2}
                      dy="0.35em"
                      fontSize={11}
                      fontWeight={600}
                      className="dash-label fill-current text-fg"
                      style={{ transform: `translateX(${labelW + w + 5}px)` }}
                    >
                      {value(row.value)}
                    </text>
                  )}
                </g>
              </g>
            )
          })}
        </svg>
      )
    } else {
      const left = 30
      const bottom = 22
      const top = 8
      const plotW = width - left - 4
      const plotH = height - bottom - top
      const band = plotW / rows.length
      const barW = Math.max(2, Math.min(56, band * 0.62))
      const labelEvery = Math.ceil(rows.length / Math.max(1, Math.floor(plotW / 64)))
      chart = (
        <svg width={width} height={height} role="img" aria-label={chartSummary(widget.title, result)} className="absolute left-0 top-0">
          <PatternDefs id={pid} />
          {ticks.map((t) => {
            const y = top + plotH - (plotH * t) / max
            return (
              <g key={t}>
                <line x1={left} x2={width - 4} y1={y} y2={y} {...GRID} />
                <text x={left - 6} y={y} dy="0.35em" textAnchor="end" fontSize={10} className={AXIS_TEXT}>
                  {value(t)}
                </text>
              </g>
            )
          })}
          <line x1={left} x2={width - 4} y1={top + plotH} y2={top + plotH} stroke={STROKE} strokeWidth={1.5} />
          {rows.map((row, i) => {
            const h = (plotH * row.value) / max
            const x = left + i * band + (band - barW) / 2
            const barTop = top + plotH - h
            // The value sits inside the bar's top when there's room, otherwise just above.
            const inside = h >= 20 && barW >= 22
            return (
              <g key={row.key} className="dash-mark" {...markProps({ x: x + barW / 2, y: barTop, label: row.label, value: value(row.value) })}>
                <rect x={left + i * band} y={top} width={band} height={plotH} fill="transparent" />
                {/* Always drawn (0 tall at zero), so a change from zero still glides. The
                    pattern is a second rect on top, in user space, so it never stretches. */}
                {/* Bar and its value lift together on hover; the axis label stays put. */}
                <g className="dash-lift dash-lift-y">
                  {[color(i), stripes].map((fill, layer) => (
                    <rect
                      key={layer}
                      className="dash-rect-y"
                      x={x}
                      y={barTop}
                      width={barW}
                      height={h}
                      fill={fill}
                      stroke={layer === 0 && h > 0 ? STROKE : 'none'}
                      strokeWidth={1.5}
                      style={{ ...enterDelay(i), '--base': `${top + plotH}px`, y: barTop, height: h } as CSSProperties}
                    />
                  ))}
                  {showLabels && row.value > 0 && (
                    // Positioned by a transitioned transform (text has no animatable `y`), so
                    // the value rides along as its bar glides to a new height.
                    <text
                      x={x + barW / 2}
                      y={0}
                      textAnchor="middle"
                      fontSize={10}
                      fontWeight={700}
                      className={`dash-fade dash-label ${inside ? '' : 'fill-current text-fg'}`}
                      fill={inside ? '#000' : undefined}
                      style={{ '--enter-delay': '350ms', transform: `translateY(${inside ? barTop + 13 : barTop - 4}px)` } as CSSProperties}
                      {...(inside ? halo(color(i)) : {})}
                    >
                      {value(row.value)}
                    </text>
                  )}
                </g>
                {i % labelEvery === 0 && (
                  <text x={x + barW / 2} y={height - 6} textAnchor="middle" fontSize={10} className={AXIS_TEXT}>
                    {shorten(row.label, 12)}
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
        <ChartTooltip tip={tip} width={width} />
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
  const { tip, markProps } = useChartTooltip()
  const rows = result.rows
  const color = seriesColor(widget.style, 0, true)
  const showLabels = widget.style?.showLabels ?? false
  const value = (v: number) => formatValue(v, result.format)

  let chart = null
  if (width > 0 && height > 0 && rows.length > 0) {
    const ticks = niceTicks(Math.max(...rows.map((r) => r.value)), TICKS)
    const max = ticks[ticks.length - 1]
    const left = 30
    const bottom = 22
    const top = 12
    const plotW = width - left - 12
    const plotH = height - bottom - top
    const step = rows.length > 1 ? plotW / (rows.length - 1) : 0
    const points = rows.map((row, i) => ({
      row,
      x: left + (rows.length > 1 ? i * step : plotW / 2),
      y: top + plotH - (plotH * row.value) / max,
    }))
    const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ')
    const labelEvery = Math.ceil(rows.length / Math.max(1, Math.floor(plotW / 72)))
    const hovered = tip ? points.find((p) => p.x === tip.x) : undefined
    const last = points[points.length - 1]
    chart = (
      <svg width={width} height={height} role="img" aria-label={chartSummary(widget.title, result)} className="absolute left-0 top-0">
        {ticks.map((t) => {
          const y = top + plotH - (plotH * t) / max
          return (
            <g key={t}>
              <line x1={left} x2={width - 12} y1={y} y2={y} {...GRID} />
              <text x={left - 6} y={y} dy="0.35em" textAnchor="end" fontSize={10} className={AXIS_TEXT}>
                {value(t)}
              </text>
            </g>
          )
        })}
        <line x1={left} x2={width - 12} y1={top + plotH} y2={top + plotH} stroke={STROKE} strokeWidth={1.5} />
        {/* Keyed on the data, so a change replays the draw-on instead of jumping. */}
        <g key={signature(rows)}>
          {area && (
            <path
              className="dash-fade"
              d={`${path} L${last.x},${top + plotH} L${points[0].x},${top + plotH} Z`}
              fill={color}
              fillOpacity={0.35}
              style={{ '--enter-delay': '250ms' } as CSSProperties}
            />
          )}
          <path className="dash-draw" pathLength={1} d={path} fill="none" stroke={STROKE} strokeWidth={4.5} strokeLinejoin="round" strokeLinecap="round" />
          <path className="dash-draw" pathLength={1} d={path} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        </g>
        {points.map((p, i) => (
          <g key={p.row.key}>
            {/* A wide invisible hit area per point, so the tooltip is easy to reach. */}
            <rect
              x={p.x - Math.max(step, 10) / 2}
              y={top}
              width={Math.max(step, 10)}
              height={plotH}
              fill="transparent"
              {...markProps({ x: p.x, y: p.y, label: p.row.label, value: value(p.row.value) })}
            />
            {showLabels && rows.length <= 16 && (
              <text x={p.x} y={p.y - 8} textAnchor="middle" fontSize={10} fontWeight={600} className="pointer-events-none fill-current text-fg">
                {value(p.row.value)}
              </text>
            )}
            {i % labelEvery === 0 && (
              // Labels near the right edge hang left, so the last one isn't cut off.
              <text x={p.x} y={height - 6} textAnchor={p.x > width - 30 ? 'end' : 'middle'} fontSize={10} className={AXIS_TEXT}>
                {p.row.label}
              </text>
            )}
          </g>
        ))}
        {/* Only the latest point and the hovered one get a marker. */}
        {[last, hovered].filter(Boolean).map((p) => (
          <rect key={`dot-${p!.row.key}`} x={p!.x - 4} y={p!.y - 4} width={8} height={8} fill={color} stroke={STROKE} strokeWidth={2} className="pointer-events-none" />
        ))}
      </svg>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={ref} className="relative min-h-0 flex-1">
        {rows.length === 0 ? <EmptyChart /> : chart}
        <ChartTooltip tip={tip} width={width} />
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

const SOURCE_UNITS = { notes: 'notes', groups: 'groups', activity: 'events' } as const

export function PieChart({ widget, result, donut = false }: WidgetProps & { donut?: boolean }) {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>()
  const { tip, markProps } = useChartTooltip()
  const pid = usePatternId()
  const rows = result.rows.filter((r) => r.value > 0)
  const sum = rows.reduce((a, r) => a + r.value, 0)
  const showLegend = widget.style?.showLegend ?? true
  const showLabels = widget.style?.showLabels ?? false
  const color = (i: number) => seriesColor(widget.style, i)
  const share = (v: number) => `${Math.round((v / sum) * 100)}%`
  const unit =
    result.format === 'percent' || (widget.query?.metric && widget.query.metric.agg !== 'count')
      ? 'total'
      : SOURCE_UNITS[widget.query?.source ?? 'notes']

  let chart = null
  if (width > 0 && height > 0 && sum > 0) {
    const size = Math.min(width, height)
    const r = size / 2 - 3
    const inner = donut ? r * 0.6 : 0
    const offsetX = (width - size) / 2
    const offsetY = (height - size) / 2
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
        style={{ left: offsetX, top: offsetY }}
      >
        <PatternDefs id={pid} />
        {/* Keyed on the data, so a change replays the turn-in. */}
        <g key={signature(rows)} className="dash-turn">
        {rows.map((row, i) => {
          const { start, end } = slices[i]
          const mid = (start + end) / 2
          const lr = donut ? (r + inner) / 2 : r * 0.62
          const lx = size / 2 + lr * Math.sin(mid)
          const ly = size / 2 - lr * Math.cos(mid)
          return (
            <g
              key={row.key}
              // Hover nudges the slice 4px outward along its middle angle (not a full ring,
              // which has no "outward").
              className="dash-slice"
              style={
                {
                  '--dx': `${rows.length > 1 ? (4 * Math.sin(mid)).toFixed(2) : 0}px`,
                  '--dy': `${rows.length > 1 ? (-4 * Math.cos(mid)).toFixed(2) : 0}px`,
                } as CSSProperties
              }
              {...markProps({
                x: offsetX + lx,
                y: offsetY + ly,
                label: row.label,
                value: `${formatValue(row.value, result.format)} (${share(row.value)})`,
              })}
            >
              <path d={arcPath(size / 2, size / 2, r, inner, start, end)} fill={color(i)} stroke={STROKE} strokeWidth={2} />
              <path d={arcPath(size / 2, size / 2, r, inner, start, end)} fill={patternUrl(pid)} />
              {showLabels && end - start > 0.4 && (
                <text x={lx} y={ly} dy="0.35em" textAnchor="middle" fontSize={11} fontWeight={700} fill="#000" className="pointer-events-none" {...halo(color(i))}>
                  {share(row.value)}
                </text>
              )}
            </g>
          )
        })}
        </g>
        {donut && (
          <g className="pointer-events-none">
            <text x={size / 2} y={size / 2} dy={inner > 40 ? '0.1em' : '0.35em'} textAnchor="middle" className="fill-current font-display text-fg" fontSize={Math.max(16, inner / 2.2)} fontWeight={700}>
              {formatValue(result.total, result.format)}
            </text>
            {inner > 40 && (
              <text x={size / 2} y={size / 2} dy="1.6em" textAnchor="middle" fontSize={11} className={AXIS_TEXT}>
                {unit}
              </text>
            )}
          </g>
        )}
      </svg>
    )
  }

  return (
    // The legend always sits below: choosing beside/below from the measured size made the
    // chart jump between the two layouts at some aspect ratios.
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div ref={ref} className="relative min-h-0 flex-1">
        {sum === 0 ? <EmptyChart /> : chart}
        <ChartTooltip tip={tip} width={width} />
      </div>
      {showLegend && sum > 0 && (
        <ChartLegend items={rows.map((r, i) => ({ key: r.key, label: r.label, color: color(i), value: share(r.value) }))} />
      )}
      <SrDataTable title={widget.title} result={result} />
    </div>
  )
}

/** A calendar grid of days (weeks as columns, Sunday on top), shaded by each day's value. */
export function HeatmapWidget({ widget, result }: WidgetProps) {
  const [ref, { width, height }] = useElementSize<HTMLDivElement>()
  const { tip, markProps } = useChartTooltip()
  if (widget.query?.groupBy !== 'day') {
    return <p className="m-auto text-center text-sm text-muted">A heatmap needs “group by day”.</p>
  }
  const values = new Map(result.rows.map((r) => [r.key, r.value]))
  const max = Math.max(1, ...result.rows.map((r) => r.value))
  const color = seriesColor(widget.style, 0, true)
  const gap = 3
  const left = 22
  const top = 16
  const cell = Math.max(6, Math.min(16, Math.floor((height - top) / 7) - gap))
  const weeks = Math.max(1, Math.floor((width - left) / (cell + gap)))
  const end = startOfDay(new Date())
  const firstWeek = addDays(startOfWeek(end, { weekStartsOn: 0 }), -7 * (weeks - 1))

  const cells = []
  const months = []
  let lastMonthLabelX = -Infinity
  for (let w = 0; w < weeks; w++) {
    const weekStart = addDays(firstWeek, w * 7)
    const x = left + w * (cell + gap)
    // A month label where a month starts, if there's room since the last one.
    if ((w === 0 || weekStart.getDate() <= 7) && x - lastMonthLabelX > 30) {
      lastMonthLabelX = x
      months.push(
        <text key={`m${w}`} x={x} y={10} fontSize={10} className={AXIS_TEXT}>
          {format(weekStart, 'MMM')}
        </text>,
      )
    }
    for (let d = 0; d < 7; d++) {
      const day = addDays(weekStart, d)
      if (day > end) continue
      const key = format(day, 'yyyy-MM-dd')
      const v = values.get(key) ?? 0
      const level = v === 0 ? 0 : Math.ceil((v / max) * 4)
      const y = top + d * (cell + gap)
      cells.push(
        <rect
          key={key}
          x={x}
          y={y}
          width={cell}
          height={cell}
          fill={level === 0 ? 'var(--color-hairline)' : `color-mix(in srgb, ${color} ${25 + level * 18.75}%, transparent)`}
          stroke={level === 0 ? 'none' : STROKE}
          strokeWidth={level === 0 ? 0 : 1}
          className="dash-cell dash-fade"
          style={{ '--enter-delay': `${Math.round((w / weeks) * 400)}ms` } as CSSProperties}
          {...markProps({ x: x + cell / 2, y, label: format(day, 'EEE, MMM d'), value: formatValue(v, result.format) })}
        />,
      )
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={ref} className="relative min-h-0 flex-1">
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
        <ChartTooltip tip={tip} width={width} />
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
