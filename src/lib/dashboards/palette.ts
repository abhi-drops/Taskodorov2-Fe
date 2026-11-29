import { COLOR_TOKENS, type ColorToken, type Palette, type WidgetStyle } from '../../types/dashboard'

/**
 * Palette tokens → CSS. Only ever returns `var(--chart-<palette>-<n>)` (defined in
 * `index.css`, with dark values), never a raw colour: the same rule as the rest of the
 * theme (docs/feat-theming.md), and why an AI-written config can't pick unreadable colours.
 */
export const PALETTE_LABELS: Record<Palette, string> = {
  default: 'Sticky',
  ocean: 'Ocean',
  sunset: 'Sunset',
  forest: 'Forest',
  mono: 'Mono',
}

export function tokenColor(palette: Palette, token: ColorToken): string {
  return `var(--chart-${palette}-${COLOR_TOKENS.indexOf(token) + 1})`
}

/** The colour of series/category `index` (0-based); `style.color` pins a single series. */
export function seriesColor(style: WidgetStyle | undefined, index: number, single = false): string {
  const palette = style?.palette ?? 'default'
  if (single && style?.color) return tokenColor(palette, style.color)
  return `var(--chart-${palette}-${(index % COLOR_TOKENS.length) + 1})`
}

/** A stat card's fill: its pinned colour, else the next in the palette by its position. */
export function statColor(style: WidgetStyle | undefined, colorIndex = 0): string {
  return style?.color ? tokenColor(style.palette ?? 'default', style.color) : seriesColor(style, colorIndex)
}
