import type { ReactNode } from 'react'
import { AnimatedIcon } from '../ui/AnimatedIcon'
import { DuplicateIcon, TrashIcon } from '../ui/icons'
import { COLOR_TOKENS, PALETTES, type DashboardWidget, type WidgetStyle } from '../../types/dashboard'
import { PALETTE_LABELS, tokenColor } from '../../lib/dashboards/palette'

const LABEL = 'text-xs font-medium text-body'

/** A joined row of options, the board's chip edge around it, the chosen one yellow. */
function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string; title?: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex overflow-hidden rounded-card border-2 border-ink shadow-card">
      {options.map((o, i) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          aria-label={o.title ?? o.label}
          title={o.title}
          onClick={() => onChange(o.value)}
          className={`min-w-0 flex-1 px-1.5 py-1 text-xs font-medium text-ink transition-colors ${i > 0 ? 'border-l-2 border-ink' : ''} ${
            value === o.value ? 'bg-sticky-yellow' : 'bg-white hover:bg-slate-50'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Field({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className={LABEL}>{label}</span>
        {note && <span className="text-[11px] text-muted">{note}</span>}
      </div>
      {children}
    </div>
  )
}

const WIDTHS = [
  { value: 3, label: '¼', title: 'A quarter of the row' },
  { value: 4, label: '⅓', title: 'A third of the row' },
  { value: 6, label: '½', title: 'Half the row' },
  { value: 8, label: '⅔', title: 'Two thirds of the row' },
  { value: 12, label: 'Full', title: 'The whole row' },
]
const HEIGHTS = [
  { value: 2, label: 'Short' },
  { value: 3, label: 'Medium' },
  { value: 4, label: 'Tall' },
  { value: 6, label: 'Taller' },
]

interface WidgetLookProps {
  widget: DashboardWidget
  columns: number
  /** Mobile shows one column, so only the height matters there. */
  heightOnly: boolean
  onStyle: (patch: Partial<WidgetStyle>) => void
  onLayout: (change: Partial<{ x: number; w: number; h: number }>) => void
  /** Where "Auto" would put the widget (null if nowhere); it's "on" when that's where it is. */
  autoSpot: { x: number; y: number } | null
  onAutoPlace: () => void
  onDuplicate: () => void
  onDelete: () => void
}

/**
 * The widget panel's "Look": colours (palettes previewed, not named in a dropdown), size as
 * plain fractions of the row, position as a tappable strip of the 12 columns, and the
 * duplicate / delete actions as one compact row.
 */
export function WidgetLook({ widget, columns, heightOnly, onStyle, onLayout, autoSpot, onAutoPlace, onDuplicate, onDelete }: WidgetLookProps) {
  const style = widget.style ?? {}
  const palette = style.palette ?? 'default'
  const isChart = ['bar', 'line', 'area', 'pie', 'donut'].includes(widget.type)
  const { x, w, h } = widget.layout
  const scale = columns / 12
  const widthOptions = WIDTHS.map((o) => ({ ...o, value: Math.max(1, Math.round(o.value * scale)) }))
  const customWidth = !widthOptions.some((o) => o.value === w)
  const customHeight = !HEIGHTS.some((o) => o.value === h)
  const isAuto = autoSpot !== null && autoSpot.x === x && autoSpot.y === widget.layout.y

  return (
    <div className="flex flex-col gap-5">
      {widget.type !== 'text' && (
        <>
          <Field label="Colours">
            <div role="radiogroup" aria-label="Palette" className="grid grid-cols-2 gap-1.5">
              {PALETTES.map((p) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={palette === p}
                  onClick={() => onStyle({ palette: p === 'default' ? undefined : p })}
                  className={`flex items-center gap-2 rounded-card border-2 border-ink px-2 py-1.5 text-xs font-medium text-ink shadow-card transition-colors ${
                    palette === p ? 'bg-sticky-yellow' : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <span className="flex -space-x-1" aria-hidden>
                    {COLOR_TOKENS.slice(0, 4).map((t) => (
                      <span key={t} className="h-3.5 w-3.5 rounded-full border border-ink" style={{ background: tokenColor(p, t) }} />
                    ))}
                  </span>
                  {PALETTE_LABELS[p]}
                </button>
              ))}
            </div>
          </Field>

          <Field label="Main colour" note={style.color ? undefined : 'Auto picks one per item'}>
            <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Main colour">
              <button
                type="button"
                role="radio"
                aria-checked={!style.color}
                onClick={() => onStyle({ color: undefined })}
                className={`h-6 rounded-card border-2 border-ink px-2 text-xs font-medium text-ink ${!style.color ? 'bg-sticky-yellow' : 'bg-white'}`}
              >
                Auto
              </button>
              {COLOR_TOKENS.map((token, i) => (
                <button
                  key={token}
                  type="button"
                  role="radio"
                  aria-checked={style.color === token}
                  aria-label={`Colour ${i + 1}`}
                  onClick={() => onStyle({ color: token })}
                  className={`h-6 w-6 rounded-full border-2 border-ink transition ${style.color === token ? 'ring-2 ring-ink ring-offset-2 ring-offset-paper' : ''}`}
                  style={{ background: tokenColor(palette, token) }}
                />
              ))}
            </div>
          </Field>

          {isChart && (
            <Field label="Show on the chart">
              <div className="flex flex-wrap gap-4">
                {[
                  { key: 'showLegend' as const, label: 'Legend', on: style.showLegend ?? ['pie', 'donut'].includes(widget.type) },
                  { key: 'showLabels' as const, label: 'Values', on: style.showLabels ?? false },
                ].map((t) => (
                  <label key={t.key} className="flex cursor-pointer items-center gap-2 text-sm text-fg">
                    <input type="checkbox" checked={t.on} onChange={(e) => onStyle({ [t.key]: e.target.checked })} className="h-4 w-4 accent-accent-purple" />
                    {t.label}
                  </label>
                ))}
              </div>
            </Field>
          )}
        </>
      )}

      {!heightOnly && (
        <Field label="Width" note={customWidth ? `Now ${w} of ${columns} columns` : undefined}>
          <Segmented label="Width" value={customWidth ? -1 : w} options={widthOptions} onChange={(v) => onLayout({ w: v })} />
        </Field>
      )}

      <Field label="Height" note={customHeight ? `Now ${h} rows` : undefined}>
        <Segmented label="Height" value={customHeight ? -1 : h} options={HEIGHTS} onChange={(v) => onLayout({ h: v })} />
      </Field>

      {!heightOnly && w < columns && (
        <Field label="Place in its row" note={isAuto ? 'In the first free spot' : 'Tap where it should start'}>
          {/* "Auto" first, then the row's columns with the widget's span filled in; tapping
              a column moves it there. */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-pressed={isAuto}
              disabled={autoSpot === null}
              onClick={onAutoPlace}
              title="Move it to the first free spot, from the top left"
              className={`h-6 shrink-0 rounded-card border-2 border-ink px-2 text-xs font-medium text-ink shadow-card transition-colors disabled:opacity-40 ${
                isAuto ? 'bg-sticky-yellow' : 'bg-white hover:bg-slate-50'
              }`}
            >
              Auto
            </button>
            <div className="flex min-w-0 flex-1 gap-0.5" role="radiogroup" aria-label="Starting column">
              {Array.from({ length: columns }, (_, i) => {
                const filled = i >= x && i < x + w
                const start = Math.min(i, columns - w)
                return (
                  <button
                    key={i}
                    type="button"
                    role="radio"
                    aria-checked={x === start && i === x}
                    aria-label={`Start at column ${start + 1}`}
                    onClick={() => onLayout({ x: start })}
                    className={`h-6 min-w-0 flex-1 rounded-sm border-2 transition-colors ${
                      filled ? 'border-ink bg-sticky-yellow' : 'border-edge bg-hairline hover:border-line'
                    }`}
                  />
                )
              })}
            </div>
          </div>
        </Field>
      )}

      <div className="grid grid-cols-2 gap-2 border-t border-hairline pt-4">
        <button
          type="button"
          onClick={onDuplicate}
          className="flex items-center justify-center gap-1.5 rounded-card border-2 border-ink bg-white px-3 py-1.5 text-sm font-medium text-ink shadow-card hover:bg-slate-50"
        >
          <AnimatedIcon icon={DuplicateIcon} size={15} />
          Duplicate
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="flex items-center justify-center gap-1.5 rounded-card border-2 border-ink bg-sticky-coral px-3 py-1.5 text-sm font-medium text-ink shadow-card hover:opacity-90 dark:text-black"
        >
          <AnimatedIcon icon={TrashIcon} size={15} />
          Delete
        </button>
      </div>
    </div>
  )
}
