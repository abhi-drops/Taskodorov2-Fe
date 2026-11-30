import { AGGREGATES, COLOR_TOKENS, FILTER_OPS, GROUP_BY, PALETTES, QUERY_SOURCES, WIDGET_TYPES } from '../../types/dashboard'
import { FIELDS } from './fields'
import { DASHBOARD_PRESETS } from './presets'
import { serializeDashboard } from './dashboardFile'
import { MAX_COLUMNS, MAX_FILTERS, MAX_LIMIT, MAX_TEXT_BODY, MAX_WIDGETS } from './validate'

/**
 * The dashboards "AI Guide": a Markdown file a user gives an outside AI assistant so it
 * can write a dashboard file, then imports the result. Built from the field catalog,
 * the config constants and a preset at download time, so it can't drift from the code
 * (unlike the templates guide, which is hand-written).
 */
export function buildAiGuide(): string {
  const fieldRows = QUERY_SOURCES.flatMap((source) =>
    FIELDS.filter((f) => f.source === source).map(
      (f) => `| ${source} | \`${f.path}\` | ${f.kind}${f.percent ? ' (0-100)' : ''} | ${f.label}${f.options ? ` — one of ${f.options.map((o) => `\`${o}\``).join(', ')}` : ''} |`,
    ),
  )
  const example = DASHBOARD_PRESETS[0]

  return `# Taskodoro dashboard AI guide

You are helping someone write a **dashboard file** for Taskodoro, a note-taking app with boards of groups and notes.
Ask what they want to see (for example "how many notes I check per week" or "counters against their targets"), then
reply with **one JSON file** in the format below, ready to save as \`something.dashboard.json\`. They import it in
Taskodoro under Apps → Dashboards → Import (or paste it into a dashboard's JSON tab).

## Data you can use

A dashboard reads three sources from one workspace:
- \`notes\`: every note (types \`basic\`, \`counter\` with a value and optional target, \`list\` = checklist).
- \`groups\`: the board's columns.
- \`activity\`: the history log (created, moved, deleted, field changes such as checking a note).

There are no tags, due dates or reminders. Use only these field names:

| Source | Field | Kind | Meaning |
|---|---|---|---|
${fieldRows.join('\n')}

Dates in filters may be epoch milliseconds, an ISO date (\`2026-01-31\`), or relative: \`now\`, \`now-7d\`, \`now-4w\`, \`now-3m\`, \`now-12h\`.

## File format

\`\`\`
{ "taskodoroDashboard": 1, "name": "My dashboard", "config": Config }
\`\`\`

Config: \`{ "version": 1, "columns": ${MAX_COLUMNS}, "widgets": [Widget, ...] }\`, at most ${MAX_WIDGETS} widgets.

Widget:
- \`id\`: unique text, 1-64 characters.
- \`type\`: one of ${WIDGET_TYPES.map((t) => `\`${t}\``).join(', ')}.
- \`title\`: up to 200 characters.
- \`layout\`: \`{ "x": 0-${MAX_COLUMNS - 1}, "y": row, "w": 1-${MAX_COLUMNS}, "h": 1-12 }\` on a ${MAX_COLUMNS}-column grid; \`x + w\` must be at most ${MAX_COLUMNS}. One row is about 88 px tall. Don't overlap widgets. Phones show them in one column automatically.
- \`query\` (every type except \`text\`):
  - \`source\`: ${QUERY_SOURCES.map((s) => `\`${s}\``).join(', ')}.
  - \`filters\` (up to ${MAX_FILTERS}): \`{ "field", "op", "value" }\`, op one of ${FILTER_OPS.map((o) => `\`${o}\``).join(', ')}. \`in\` takes an array, \`between\` takes \`[from, to]\`.
  - \`groupBy\`: ${GROUP_BY.map((g) => `\`${g}\``).join(', ')}. \`priority\`, \`completed\` need \`notes\`; \`action\` needs \`activity\`; \`day\`/\`week\`/\`month\` bucket by creation time (weeks start on Sunday) and fill empty days.
  - \`metric\`: \`{ "agg": ${AGGREGATES.map((a) => `"${a}"`).join(' | ')}, "field" }\`; \`field\` is required for sum, avg, min and max only. The average of a yes/no field is a percentage. \`percent\` (no field) is the share of all rows in the source that match the filters, e.g. "% abandoned" = a filter on the abandoned group with \`"agg": "percent"\`.
  - \`sort\`: \`{ "by": "value" | "label", "dir": "asc" | "desc" }\`; \`limit\`: 1-${MAX_LIMIT}.
- \`style\` (optional): \`palette\` one of ${PALETTES.map((p) => `\`${p}\``).join(', ')}; \`color\` one of ${COLOR_TOKENS.map((c) => `\`${c}\``).join(', ')} (never a hex colour); \`showLegend\`, \`showLabels\` true/false.
- \`text\`: the body of a \`text\` widget (simple Markdown, up to ${MAX_TEXT_BODY} characters).

Which type to pick: \`stat\` for one number; \`bar\`, \`pie\`, \`donut\` for categories; \`line\`/\`area\` with a day/week/month
groupBy for trends; \`progress\` for percentages per category; \`table\`/\`list\` for ranked rows; \`heatmap\` with
\`groupBy: "day"\` for a calendar of activity.

## A complete example

\`\`\`json
${serializeDashboard(example.name, example.config)}
\`\`\`
`
}
