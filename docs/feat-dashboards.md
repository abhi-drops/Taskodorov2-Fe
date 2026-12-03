# Feature: Dashboards

**Status:** built in this repo on `feat/ai-dashboard` (2026-11-29). The backend half is in
`Taskodoro-Be` on the same branch (`docs/feat-dashboards.md` there). This file started as the
frontend plan; the **As built** section right below records what shipped and where it differs
from the plan, and the rest is the plan/contract it was built from (still accurate unless
"As built" says otherwise).

## As built

**Files.** Types `types/dashboard.ts`. Engine and helpers in `lib/dashboards/`: `validate.ts`
(port of the backend validator, same messages), `fields.ts` (field catalog), `query.ts`
(`runQuery`), `layout.ts` (grid packing), `editConfig.ts` (pure editor edits), `presets.ts`,
`palette.ts`, `chartMath.ts`, `dashboardFile.ts` (Export/Import JSON), `aiRequest.ts`,
`aiGuide.ts`, `useDashboardData.ts`. Storage `lib/db/dashboards.ts` (+ `dashboardsSchema.ts`,
split out so `sqlite.ts` can import the `CREATE TABLE` without a cycle). UI in
`components/dashboards/` (`DashboardView`, `WidgetFrame`, `charts.tsx`, `simpleWidgets.tsx`,
`widgetRegistry.ts`, `WidgetForm`, `WidgetList`, `AiDashboardDialog`, `DashboardDialogs`),
`components/DashboardsShell.tsx`, pages `DashboardsPage` / `DashboardPage` /
`DashboardEditorPage` (all lazy routes), hooks `common_logics/useDashboards`, `useDashboard`,
`useDashboardEditor`, `useAiDashboard`. API `lib/api/dashboards.ts`. Engine checks:
`scripts/dashboards-check.ts` (no test runner; the run command is in its header).

**Decisions taken while building.**
- **Weeks start on Sunday**, matching the Diary calendar (react-day-picker's locale default;
  nothing in the app sets a week start). `QueryContext.weekStart` is `0`.
- **Heatmap = calendar grid** (GitHub-style: weeks as columns, Sunday on top), needs
  `groupBy: 'day'`; it shows as many recent weeks as fit the widget's width.
- **Layout editing = x / width / height steppers + drag-to-reorder** (a `@dnd-kit` handle,
  keyboard-operable). No free drag/resize on the grid. Reordering re-flows the grid left to
  right in the new order (`flowLayout`), so a manual column is reset by a reorder.
- **Time buckets use `createdAt`** for every source. "Checked over time" is the activity
  source with the derived field `isCheck` (a `completed` field change to `'1'`), not notes by
  `completedAt`. A filter `createdAt gt|between <date>` also sets where empty buckets start
  filling from, so "last 30 days" draws 30 days even on a fresh install.
- **Relative dates** in filter values: `now`, `now-7d`, `now-4w`, `now-3m`, `now-12h` (plus
  epoch ms or an ISO date). They are plain strings, so no backend change.
- **`percent` aggregate** (no field): matching rows as a share of every row in the source
  before filters, so "% abandoned" is a `group eq <name>` filter with `metric: { agg: 'percent' }`.
  Grouped, each bucket is its own share of that same total (a donut sums to the filtered share).
  Needs backend with `percent` in its aggregate list (deployed together).
- **Average of a yes/no field is a percentage** (e.g. `avg completed` = completion rate), and
  fields marked `percent` in the catalog (`list.percentDone`, `counter.percentToTarget`) are
  shown as `%`. Progress bars use the value as a percentage when the result is one, otherwise
  the share of the largest row.
- **Grid collapse** is by the dashboard's own measured width (`useElementSize`), not the
  window: 12 columns, 6 below 760 px (widgets re-packed first-fit in reading order, since
  halved x positions collide), and on the mobile layout (`isMobile`) one column with small
  numbers paired two per row. Overlapping configs are resolved at render time by moving a
  widget down; nothing is written back.
- **Editor saving** is explicit (Save button, disabled while the draft or the JSON tab is
  invalid, with the reason beside the tabs). Leaving with unsaved changes asks first via
  React Router's `useBlocker` (covers TopNav links, browser back and the Android back button,
  which navigates through the router), plus `beforeunload` on web. Title/text typing and JSON
  typing fold into one undo step per second of typing.
- **AI "Edit"** opens the editor on an unsaved draft (`/apps/dashboards/new/edit`, the config
  in navigation state); its first Save creates the dashboard. Regenerate re-sends the same
  prompt; "Change request" goes back to the prompt.
- **AI request schema** sends every catalog field (`source, field, kind, label, options`) and
  up to 50 group names, plus `stats` (`buildAiStats`: notes per group/type/priority, checked
  count, created/checked date ranges, activity total; counts only, no note text, so it is
  always sent). The sample, when opted in, is now the 8 most recently updated notes, catalog
  fields only, titles cut to 40 characters (it was 30 and 60: raw rows were the bulk of the
  prompt). The backend assigns ids and layout itself, so the response config is complete.
  The consent is
  `taskodoro.dashboards.aiShareSample` in Preferences (off by default), changed from the
  checkbox in the AI dialog.
- **AI Guide for outside assistants** is generated at download time from the field catalog,
  the config limits and the Overview preset (`lib/dashboards/aiGuide.ts`), so it can't drift.
  `AiGuideDialog` gained a `subject` prop for its dashboard wording. Since 2026-12-01 its
  toolbar button is hidden unless Settings → AI → "AI Guides for other assistants" is on
  (`feat-ai-templates.md`).
- **AI dialog look** (`AiDashboardDialog`): the same violet `AiStage` / `AiWorking` / compact
  `AiResultHeader` as the template dialog, with the AI Gin mascot; see `style-guide.md`, "AI
  surfaces". The example chips hide and the prompt box grows once the user types.
- **Pulled rows** carry an extra `serverSeq`; `upsertDashboardFromServer` ignores it.
- **Look (UI pass, 2026-11-29).** Charts sit on paper cards with a 2px `line` edge and the
  card shadow; the title is a small white ink-bordered chip across the top edge (like a
  group's chip on its column). Stat cards are sticky notes: filled with `style.color`, or
  the next of yellow → coral → blue → green by their order among stat cards (`statColor`,
  `palette.ts`), black text, and a "+N this week" chip for counts and sums (the same query
  with `createdAt gt now-7d`, computed in `useWidgetResults`). The pie/donut legend is
  always below (no beside/below switching), with the total and a unit word in the donut's
  centre. Charts use 3 dashed grid lines, ink-outlined marks, and a hover/tap tooltip chip
  (`useChartTooltip` + `ChartTooltip`) instead of SVG `<title>`s.
- **Colours, patterns, motion (second pass, same day).** Every palette except `mono` is
  built from the four sticky tokens and `color-mix`es of them (`index.css`), so charts match
  the board and follow light/dark with no separate dark values. Every fill carries the same
  faint diagonal ink stripes (`lib/dashboards/patterns.ts`): CSS on stat cards and progress
  bars (`.dash-pattern`, faded out under the card's text), an SVG `<pattern>` overlay on bars
  and slices (`PatternDefs`), with labels on fills given a halo in the fill colour. One
  pattern on purpose: a first version gave each series its own (stripes/dots/grid/lines),
  which made similar cards and slices of one chart look inconsistent; colour alone tells
  them apart. Motion (`.dash-*` in `index.css`, off under reduced motion): widgets
  settle in once, staggered in reading order; bars grow from the baseline and glide to new
  sizes on a data change (their `y`/`height`/`width` animate as CSS properties, so the
  pattern isn't stretched; the entrance uses `animation-fill-mode: backwards` because a
  filling animation would block the transition); value labels ride along via a
  transitioned transform; lines draw on and pies turn in, replayed when the data changes
  (keyed on a data signature); stat numbers count up (`useCountUp`); heatmap cells fade in
  across the weeks and cross-fade colour.
- **Hover** (same day; `.dash-card`, `.dash-mark`, `.dash-slice` … in `index.css`, off
  under reduced motion): a card lifts 1-2px with a deeper hard shadow and its stripes drift
  (the CSS tile is sized to one seamless repeat, 12.728px; the SVG pattern slides a group of
  two lines one tile apart); stat titles/numbers and chart title tabs grow 5-8%; a hovered
  bar lifts 3px with its value label growing to 12px; donut/pie slices nudge 4px outward;
  heatmap cells, legend items and list rows grow; table rows highlight. Tap does the same on
  touch.
- **Widget editor = a sentence** (2026-11-30, replacing the field/condition/value form):
  "Show **the number** of **checked notes** created **in the last 7 days** + condition, split by
  **group**, as **a bar chart**." Each bold word opens its choices in a tray under the sentence
  (`components/dashboards/WidgetSentence.tsx`); the phrases and their mapping to and from a
  query are in `lib/dashboards/sentence.ts` (subjects = a source plus defining conditions,
  e.g. "times I checked a note" = activity + `isCheck`; time = a `createdAt gt now-…` filter;
  clauses "in group …" / "with priority …"; source-specific measures). A query the sentence
  can't fully say keeps the extra conditions and notes "N more conditions, see Advanced";
  Advanced (collapsed) holds the old raw controls and the type list. Quick starts fill in a
  whole widget (behind a "Quick start" button, opening in the same tray). The words are
  styled as highlighted text, not boxed chips, so the panel stays calm. The title follows the sentence (`autoTitle`) until the user types their own;
  a hint with "Fix it" appears when the chart type and split don't fit (a line chart without a
  time split, a bar chart with nothing to compare). Colours and size sit under "Look"
  (`components/dashboards/WidgetLook.tsx`): palettes as previewed chips, main colour dots,
  width as fractions of the row (¼ ⅓ ½ ⅔ Full) and height as Short/Medium/Tall/Taller
  (a note shows any other saved size), position as a tappable strip of the row's 12
  columns with an "Auto" button in front (`autoSpot`/`autoPlace` in `editConfig.ts`: the first
  free spot scanning from the top left at the widget's size, which can also move it up into a
  gap; shown as on while the widget is already there), and Duplicate/Delete as one compact row. This replaced the x/w/h steppers;
  layout decisions above that mention steppers now mean these controls. A node
  graph was considered and rejected: every query is the same straight pipeline from one
  source, and wiring is poor on phones.
- **View-only controls** (never saved): each chart has "show as table" and "expand" (a
  large dialog with the chart and its numbers) buttons on its top edge, hidden in the
  editor. The view page has a date-range switch (As saved / 7 / 30 / 90 days / All time;
  a `Select` on phones) that rewrites only time-based widgets' `createdAt` filters
  (`lib/dashboards/dateRange.ts`); totals are left alone.
- **Hidden data tables** are wrapped in a `sr-only` div: a `<caption>` lays out outside the
  table's own box, so `sr-only` on the table left the widget title printed over the chart.
- **AI wait time.** The backend allows 80 s per model call and a 95 s overall deadline
  (backend `docs/feat-dashboards.md`). The client sets no timeout of its own (the user can
  Cancel), and the loading text says "a minute or more" and steps through its messages
  every 15 s.

**Not verified here.** A real AI generation (the local backend had no `OPENROUTER_API_KEY`, so
it returns 503; the 503 message, the request body without `sample`, the preview, the dropped-
widget notice and Save were checked with a stubbed response). Sync between two signed-in
browsers (sync needs Google sign-in; the push/pull wire format was checked against the local
backend directly). Android (touch drag vs scroll, back button in the editor).

Dashboards is a new app under **Apps** (next to Diary and Templates). A user builds
dashboards per workspace out of widgets (stat cards, charts, tables, lists, progress bars)
that read **the notes, groups and activity already stored locally**. A dashboard is a JSON
**config**; the UI renders that config like a template. Configs can be edited by hand in a
visual editor, started from preset configs, or **generated by AI**.

## Principles

- **All queries run on the device.** The backend never sees dashboard queries or runs
  aggregations. It stores the config (sync) and proxies the AI call. This is also why the
  Cloudflare free-tier CPU limit is not a frontend concern.
- **Offline-first, guest-first.** Dashboards work with no account. Sync and AI are the only
  parts that need a sign-in/network, like the rest of the app (see `CLAUDE.md`).
- **The config is the single source of truth.** Renderer, editor, presets, AI output and
  sync all speak the same versioned JSON. No widget state lives anywhere else.
- **Palette tokens, never hex.** Colors in a config are tokens (`accent1..8` + a named
  palette). The renderer maps them to CSS variables, so dark mode and contrast come for free
  and the AI cannot emit unreadable colors.
- **Reuse the existing patterns**: `dirty` flag + `withDb` + `notifyLocalChange`
  (`lib/db/templates.ts` is the closest model), `APPS` registry, `SidebarPanelLayout`, lazy
  routes, semantic theme tokens.

## Where it fits in the app

### Apps registry and routes

- `components/appsList.ts`: add `'dashboards'` to `AppId` and one entry to `APPS`
  (`{ id: 'dashboards', label: 'Dashboards', to: '/apps/dashboards', icon: DashboardsIcon }`);
  add `DashboardsIcon` to `components/ui/icons.ts`. Desktop sidebar, the collapsed icon rail
  and the mobile chip list all read this list, so nothing else is needed for the nav entry.
- `router/routes.tsx`: **lazy-loaded**, like Diary, so the chart/editor code is not in the
  start-up bundle:
  - `/apps/dashboards`: list of this workspace's dashboards (+ create).
  - `/apps/dashboards/:dashboardId`: view a dashboard.
  - `/apps/dashboards/:dashboardId/edit`: the editor (on mobile a full page; on desktop it can
    be a side panel over the view, see Editor).
- Shell: new `DashboardsShell` following `DiaryShell`/`TemplatesShell` (workspace switcher
  and search in the header slots since dashboards are workspace-scoped, the Apps list toggle
  at the far left of the toolbar using `APPS_PANEL_KEY`).
- Android back button: pushes/pops on the router like Diary, so `useAndroidBackButton`
  works unchanged. The editor should register a `backHandlers` entry to confirm discarding
  unsaved edits (see `lib/platform/backHandlers.ts`, `feat-navigation.md`).

### Types

New `src/types/dashboard.ts`. The config types below are copied verbatim from the backend's
`src/lib/dashboardConfig.ts`; keep them in step (same convention as `ActivityEventRow` in
`types/sync.ts`).

```ts
export interface Dashboard {
  id: string
  workspaceId: string
  name: string
  position: number
  config: DashboardConfig
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

export interface DashboardConfig {
  version: 1
  columns: number // 1-12, normally 12
  widgets: DashboardWidget[] // max 40
}

export interface DashboardWidget {
  id: string // unique within the dashboard, <= 64 chars
  type: 'stat' | 'bar' | 'line' | 'area' | 'pie' | 'donut' | 'progress' | 'table' | 'list' | 'heatmap' | 'text'
  title: string // <= 200 chars
  layout: { x: number; y: number; w: number; h: number } // x 0-11, w 1-12, x+w <= columns, h 1-12
  query?: WidgetQuery // required for every type except 'text'
  style?: {
    palette?: 'default' | 'ocean' | 'sunset' | 'forest' | 'mono'
    color?: 'accent1' | 'accent2' | 'accent3' | 'accent4' | 'accent5' | 'accent6' | 'accent7' | 'accent8'
    showLegend?: boolean
    showLabels?: boolean
  }
  text?: string // body of a 'text' widget, <= 2000 chars
}

export interface WidgetQuery {
  source: 'notes' | 'groups' | 'activity'
  filters?: { field: string; op: 'eq' | 'neq' | 'gt' | 'lt' | 'in' | 'between'; value: FilterValue }[] // max 10
  groupBy?: 'group' | 'priority' | 'type' | 'completed' | 'action' | 'day' | 'week' | 'month'
  metric?: { agg: 'count' | 'sum' | 'avg' | 'min' | 'max'; field?: string } // field required unless count
  sort?: { by: 'value' | 'label'; dir: 'asc' | 'desc' }
  limit?: number // 1-100
}
export type FilterValue = string | number | boolean | (string | number | boolean)[]
```

Add `export type DashboardRow = Dashboard` to `types/sync.ts` and `dashboards?: DashboardRow[]`
to `SyncChanges` (optional, same reason as `userState`).

A runtime `validateDashboardConfig(raw): { ok: true; config } | { ok: false; errors }` lives in
`lib/dashboards/validate.ts`, a port of the backend validator (same rules, same messages).
It runs on **every** config the app loads (local DB, pulled from sync, AI response, imported
JSON), because the backend only shape-checks configs during sync. An invalid dashboard must
not crash the page: show it as "This dashboard can't be displayed" with a JSON view and a
delete button.

## Local storage

New SQLite table, created in `SCHEMA_SQL` in `lib/db/sqlite.ts` (a new table can use plain
`CREATE TABLE IF NOT EXISTS`, no `ensureColumn` needed):

```sql
CREATE TABLE IF NOT EXISTS dashboards (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  position INTEGER NOT NULL,
  config TEXT NOT NULL,            -- JSON
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  dirty INTEGER NOT NULL DEFAULT 0
);
```

- Like every other entity: client-generated `crypto.randomUUID()` ids, epoch-ms times,
  **soft delete only**, every read filters `WHERE deleted_at IS NULL` in SQL.
- New `lib/db/dashboards.ts`, modelled on `lib/db/templates.ts`: `listDashboards(workspaceId)`,
  `getDashboardById`, `createDashboard({ workspaceId, name, config })`, `updateDashboard(id,
  { name?, config? })`, `duplicateDashboard`, `deleteDashboard`, `reorderDashboards`. Each
  write sets `dirty = 1`, bumps `updated_at`, and calls `notifyLocalChange()`. All go through
  `withDb`.
- Sync helpers in the same file: `collectDirtyDashboards(db, limit)`,
  `upsertDashboardFromServer(db, row)` (writes by the row's own id, `dirty = 0`, never
  through `createDashboard`), `clearDashboardDirty(db, pushed)` (only clears when
  `updated_at` still matches, as `clearTemplateDirty` does).
- A workspace deleted locally should soft-delete its dashboards too (find where
  `deleteWorkspace` cascades to groups/notes in `lib/db/workspaces.ts` and add dashboards).
  The backend does not cascade a workspace delete to dashboards on its own.
- `wipeSyncedData` and `resetToDefault` (`lib/db/reset.ts`): add `dashboards` to the table
  list so logout and "Reset to Default" wipe them.
- The `dirty` column loop in `migrateSchema()` is for tables that already existed; the new
  table has `dirty` in its `CREATE TABLE`, so it does not need to be added there.
- Dashboards **do not write `activity_events`** (they are not part of the board diary).

## Sync wiring

Follows `docs/phase3-sync-plan-from-be.md` and the onboarding-flags precedent
(`feat-onboarding-sync-from-be.md`). The backend contract:

| | Field | Notes |
|---|---|---|
| Request | `changes.dashboards` | optional, max 100 rows per request |
| Response | `changes.dashboards` | always present, `[]` when nothing new |

Server rules to know: upsert by id, **latest push wins** (no `updatedAt` guard, like notes),
soft delete via `deletedAt`, a `workspaceId` the account does not own is a 400 for the whole
request, and the `keep_local` first-sync strategy soft-deletes the account's existing
dashboards. The server only checks that `config` is a plain object with a `widgets` array of
at most 40, and `name` is at most 200 chars. Anything else invalid is the frontend's problem.

Changes (each mirrors the templates/notes line next to it):

- `lib/sync/collectChanges.ts`: `emptyChanges()` gets `dashboards: []`; `PushReceipt` gets
  `dashboards: { id; updatedAt }[]`; add a dashboards phase **after notes** (a dashboard
  references its workspace, and the server's ownership rule needs the workspace to be owned or
  new in the same request, so it must come after the workspaces phase) and before templates;
  `markEverythingDirty` gets `UPDATE dashboards SET dirty = 1`.
- `lib/sync/applyChanges.ts`: loop `changes.dashboards ?? []` into `upsertDashboardFromServer`
  after notes (tolerate an older server that omits the field).
- `lib/sync/syncEngine.ts`: call `clearDashboardDirty(db, batch.receipt.dashboards)` next to
  the other `clear*Dirty` calls.
- `types/sync.ts`: as above.
- Pulled configs are stored verbatim; they are validated when displayed, not when applied.
- **No new triggers.** `notifyLocalChange()` already schedules a push 5 s after an edit; the
  editor should debounce its own saves (600 ms like the note editor) so one editing session is
  one push.

**Ship order: deploy the backend first, then release the frontend.** Same hazard as the
onboarding flags: an older server ignores `changes.dashboards`, accepts the request, stores
nothing, and the client then clears `dirty` as if it had been saved. Dashboards created
against an old server would be silently dropped and never retried.

## Query engine

`lib/dashboards/query.ts`: a **pure function**, no React, no DB access, unit-testable in
isolation:

```ts
runQuery(query: WidgetQuery, data: DashboardData, ctx: { now: number; weekStart: 0 | 1 }): QueryResult
// DashboardData = { notes: Note[]; groups: Group[]; events: ActivityEvent[] }
// QueryResult   = { rows: { label: string; value: number; key: string }[]; total: number }
```

Pipeline: pick the source array, apply `filters`, bucket by `groupBy`, aggregate with
`metric` (default `count`), sort, then `limit`.

- **Data loading** (`lib/dashboards/useDashboardData.ts`): load once per workspace with the
  existing reads: `listNotesByWorkspace`, `listGroups`, and for activity
  `listEventsBetween`/`listEventsBefore` from `lib/db/events.ts`. Load only the sources the
  dashboard's widgets actually use (skip events when no widget uses `activity`). Re-load on
  `onLocalChange` (`lib/db/localChange.ts`) with a short debounce, so edits made on the board
  or pulled by sync refresh the open dashboard.
- Run every widget's query against the same loaded arrays and memoize per widget on
  `JSON.stringify(query)` + the data's identity. A 40-widget dashboard over a few thousand
  notes is a few milliseconds of array work; do not push this into SQL.
- **Field catalog** (`lib/dashboards/fields.ts`): the one list the editor, the engine and the
  AI request all share. Each field has `source`, `path`, `label`, `kind`
  (`category | number | date | boolean | text`) and, where needed, a resolver. Initial set,
  from the real data model:
  - `notes`: `title`, `type` (basic/counter/list), `priority` (low/normal/medium/high),
    `completed`, `completedAt`, `createdAt`, `updatedAt`, `group` (resolved to the group's name
    from `groupId`), `payload.value`, `payload.target`, derived `list.itemCount`,
    `list.doneCount`, `list.percentDone`, `counter.percentToTarget`, `status.count`.
  - `groups`: `name`, `noteCount` (derived), `completedCount` (derived).
  - `activity`: `action` (created/moved/deleted/field_changed), `entityType`, `field`,
    `createdAt`, `fromGroup`/`toGroup` (resolved names).
  - There are **no tags, due dates or reminders** in the data model today, so no widget can use
    them. When one is added, add it here and nowhere else.
  - The backend only checks field names by pattern, so adding a field never needs a backend
    deploy. An unknown field in a loaded config must degrade that one widget ("Field no
    longer available"), not the whole dashboard.
- **Time buckets**: `day|week|month` use the device's local time zone (the Diary does the
  same; see `feat-diary.md` for the existing day-boundary helpers and reuse them). Fill empty
  buckets in a range so line/area charts do not skip days.
- `completed` uses the same definition as the rest of the app (`lib/notes/noteChecked.ts`)
  rather than the raw column alone, so counters and checklists agree with the board. Respect
  "Hide Notes After": hidden-but-checked notes are still data, so they **are** counted.
- Cap rendered output: tables and lists show at most `limit` (default 10, max 100) rows;
  charts group the long tail into "Other" past ~12 categories.

## Rendering

`lib/dashboards/` and `components/dashboards/`:

- `DashboardView`: takes a validated `DashboardConfig` + loaded data and lays widgets out.
- `WidgetFrame`: title, loading/empty/error states, an edit affordance in edit mode.
- One component per widget type: `StatWidget`, `BarChart`, `LineChart`, `AreaChart`,
  `PieChart` (also donut), `ProgressWidget`, `TableWidget`, `ListWidget`, `HeatmapWidget`,
  `TextWidget` (reuse `components/ui/Markdown.tsx`). A `widgetRegistry.ts` maps `type` to
  component so adding a type is one entry plus one component, mirroring `APPS`.
- **Charts: hand-rolled SVG, no chart library.** The bundle is bundled locally (offline-first)
  and the Diary already had to be lazy-loaded for ~270 kB of libraries. Bar, line, area, pie,
  donut, progress and heatmap are simple geometry over `QueryResult`; a shared scale helper
  and a tooltip/legend component keep them consistent. If a library is ever chosen instead,
  it must be code-split with the dashboards route and weighed against the Capacitor bundle.
- **Accessibility**: every chart gets a text equivalent (an `aria-label` summary and a
  visually-hidden table of the data), values on bars/slices when `showLabels`, and never relies
  on color alone (legend + labels).

### Palette

`lib/dashboards/palette.ts` maps `palette` + `color` tokens to colors. Reuse the existing
semantic system in `src/index.css`: the four sticky colors already have light and dark values
(`--color-sticky-yellow/coral/blue/green`). Define `--color-chart-1..8` per palette in
`index.css` (light values, overridden under `<html data-theme="dark">`) rather than hardcoding
hex in components, and have the renderer only emit `var(--color-chart-N)` (the same rule as
`feat-theming.md`: no raw colors on surfaces). `default` should lead with the four sticky
colors so a dashboard looks like the board. Palettes:
`default | ocean | sunset | forest | mono`. Series colors are assigned in order from the
palette; `style.color` pins a single-series widget to one token. Check contrast of each
palette against both `panel` backgrounds in light and dark.

### Layout and mobile

Config layout is a 12-column grid (`x, y, w, h`). Rendering is CSS Grid, not absolute
positioning:

- **Desktop / wide**: `grid-template-columns: repeat(columns, 1fr)`, each widget placed with
  `grid-column: x+1 / span w`, `grid-row: y+1 / span h`, row height a fixed unit (for
  example 88 px) so `h` maps to a predictable height.
- **Tablet**: 6 columns; each widget's `w` is clamped to `ceil(w / 2)`, ordered by `(y, x)`.
- **Mobile / narrow** (follow `lib/platform/mobileLayout.ts` and the existing breakpoint
  convention rather than adding a new one): a **single column**, widgets in `(y, x)` order,
  height from `h` but with a sensible minimum so a chart is never squashed; tables scroll
  horizontally inside their frame; `stat` widgets may pair two per row (`w <= 4` on the
  desktop grid) to avoid a long list of tiny cards.
- The collapse is derived from the config at render time. **Nothing mobile-specific is stored**,
  so one config works on every screen, and AI output never has to think about phones.
- Use the viewport/container width (a `ResizeObserver` hook, like `useFillViewportHeight`)
  rather than only media queries, because on desktop the dashboard sits inside a resizable
  `SidePanel` layout and its width is not the window width.

## Editor

Goal: a user can build everything without touching JSON, while power users can.

- **Entry points**: "New dashboard" opens a dialog of tiles: *Generate with AI* (first), each
  *preset* and *Blank* (see "New dashboard dialog" at the end of this file). A dashboard's menu has Rename, Duplicate, Edit, Delete (`ConfirmDialog`).
- **Edit mode** (`DashboardEditor`, `common_logics/useDashboardEditor.ts` holding the draft
  config and undo/redo stack):
  - Add widget (type picker), duplicate, delete, reorder.
  - **Widget form**, driven entirely by the field catalog so it never offers an invalid
    combination: title; data source; filters (field → op → value, with value input chosen by
    field `kind` and category values listed from the data, e.g. real group names); group by;
    metric (aggregation + numeric field); sort; limit; type-specific options (legend/labels).
  - **Colors**: palette picker and a color-token swatch row (reuse `SwatchPicker` styling), no
    free color input.
  - **Layout**: desktop drag/resize on the grid using the already-installed `@dnd-kit` (snap to
    grid cells), plus plain **x / w / h steppers** that work on touch and as the keyboard
    path. On mobile, the editor edits order and height only, since mobile is a single column.
  - Live preview of the widget as the form changes (it is just `runQuery` + the renderer).
  - **JSON tab**: view/edit the raw config, validated on every change with
    `validateDashboardConfig` and the errors shown inline. Also "Copy JSON" / "Import JSON" for
    sharing, using `lib/platform/fileTransfer.ts` the way Templates export/import does.
- **Saving**: edits autosave to the draft in memory; "Save" (or leaving with a confirm)
  writes via `updateDashboard`. Do not write to SQLite on every keystroke, since each write
  marks the row dirty and schedules a sync push.
- Validation gates saving: an invalid draft cannot be saved, and the UI says which widget and
  field is wrong.

### Presets

`lib/dashboards/presets.ts`: a handful of built-in configs shipped in the bundle (not stored
in the DB, not synced), picked in the new-dashboard dialog and instantiated by copying with
fresh widget ids. Suggested set: **Overview** (totals and completion rate, notes per group,
priority split), **Counters** (progress toward counter targets), **Activity** (created vs
completed over time, moves per day, busiest day), **Checklists** (list completion). Each is a
plain `DashboardConfig`, so they double as the reference examples for the AI prompt and as
fixtures for testing the renderer.

## AI generation

Backend: `POST /ai/dashboard` (auth required). Details and error codes are in the backend doc;
the frontend contract:

```ts
// request
{ prompt: string /* 1-500 chars */, workspaceName?: string,
  schema?: { groups: string[]; fields: FieldCatalogSubset },
  sample?: object[] /* at most 30 rows */,
  currentConfig?: DashboardConfig /* to modify an existing dashboard */ }
// response 200
{ config: DashboardConfig } // already validated server-side
```

- New `lib/api/dashboards.ts` (`dashboardApi.generate(payload, token)`) using `api.post` from
  `lib/api/client.ts`. **Note the error body shape:** the backend's `/ai/dashboard` returns
  `{ error: string }`, not the `{ message }` that `ApiError` reads, so `err.message` will be the
  generic "Request failed (503)". Read `(err.body as { error?: string }).error` for the text, and
  map: 401 → "Sign in to use AI", 413/400 → shorten the request, 503 → "AI is temporarily
  unavailable, try again", 502 → "Couldn't build a valid dashboard, try rephrasing".
- **Requires an account**: show the AI option disabled with an explanation for guests, the way
  Google Sign-In is shown disabled when unconfigured. It also needs network; fail with the same
  offline messaging the rest of the account features use.
- **What is sent**: the user's prompt, workspace name, and the *schema* (group names plus the
  field catalog entries relevant to the sources), built by `lib/dashboards/aiRequest.ts`.
- **Data sample is opt-in.** Sending sample rows means note content leaves the device, so the
  dialog has an explicit toggle, **off by default**, with plain wording ("Share up to 30 recent
  notes' titles and fields so the AI can pick better charts"). When on, send only the fields
  the catalog uses, with titles truncated (for example 60 chars) and descriptions never sent.
  Persist the choice in `preferences.ts` so it is asked once, but make it easy to turn off.
  Update `docs/feat-onboarding.md` and any privacy wording if shown there.
- **Flow** (`AiDashboardDialog`, `common_logics/useAiDashboard.ts`): prompt box with example
  chips → loading state (the free model can take a minute or more: the backend allows 80 s
  per model call and a 95 s deadline including one repair retry; show progress text and allow
  cancel via `AbortController`) → **preview** the returned config rendered with the user's real
  data → *Save*, *Regenerate*, or *Edit* (opens the editor with the config as the draft).
  Nothing is saved until the user picks Save, and the AI never overwrites an existing
  dashboard: "Modify with AI" (sends `currentConfig`) produces a preview that replaces the
  draft only on confirm.
- **Always re-validate** the response with `validateDashboardConfig` even though the server
  did. Then run a cheap semantic pass: drop or flag widgets whose fields do not exist in this
  workspace's catalog, and de-duplicate widget ids.
- Existing precedent: Templates already has an **AI Guide** (`components/AiGuideDialog.tsx`,
  `lib/templates/aiGuide.md`) for pasting a prompt into an external chatbot. A similar
  "copy a prompt + the config spec" fallback is cheap for dashboards and works offline and
  for guests (they paste the resulting JSON into the editor's Import JSON). Consider adding it
  as a secondary option; `lib/dashboards/aiGuide.md` can be generated from the same field
  catalog and spec so it never drifts.
- No rate limit exists server-side yet. The UI should still disable the button while a
  request is in flight and debounce regenerate, so a user cannot spam the free model.

## Onboarding, theming, bundle

- **Onboarding**: add a tour for the new app following `lib/onboarding/tours.ts`/`flags.ts`
  (flag key like `tour.dashboards`, synced through `userState` automatically). A first-open
  empty state with the preset gallery acts as the main nudge; keep the tour short.
- **Theming**: widgets sit on `panel`/`paper` surfaces and use the chart tokens above; test
  both light and dark. Charts are not "light islands", they should follow the theme.
- **Bundle**: dashboards code must live entirely behind the lazy route chunk (editor, renderer,
  presets, query engine). Check the production build output before and after, and keep the
  initial chunk unchanged. `sql.js` stays pinned at `1.11.0` (see `CLAUDE.md`).
- **Android**: no new plugins or native changes. Verify the editor's drag handling does not
  fight scrolling on touch (use a drag handle, and the steppers as the primary touch path).

## Implementation order

1. Types, `validateDashboardConfig`, field catalog, `runQuery` + unit tests (there is no test
   runner in the repo; add one only if you want these tests, otherwise verify with a small
   script or in the browser against the presets).
2. `dashboards` table + `lib/db/dashboards.ts` + reset/wipe hooks.
3. Renderer, palette tokens in `index.css`, widgets, presets, read-only view, route + Apps entry.
4. Editor (forms, layout controls, JSON tab, preview, autosave-to-draft).
5. Sync wiring (types, collect, apply, receipts, `markEverythingDirty`). **Needs the backend
   deployed with migration `0006` first.**
6. AI dialog, request builder, consent toggle, error mapping (needs `OPENROUTER_API_KEY` on the
   deployed worker).
7. Onboarding tour, docs, changelog.

## Verification

- `npm run lint` and `npm run build` (type-check) clean.
- Unit-level: `runQuery` against fixture notes (counts, group-by priority, day/week/month
  buckets incl. empty buckets, sum/avg over `payload.value`, filters of each op, `limit`, sort)
  and `validateDashboardConfig` against the presets and a set of invalid configs.
- Browser (`npm run dev`), against local backend (`npm run dev` in `Taskodoro-Be`):
  create a dashboard from each preset, edit widgets, check live data updates when a note is
  checked on the board in another tab, undo/redo, invalid JSON blocked from saving.
- Responsive: view and edit at 375 px, 768 px and desktop; confirm the single-column collapse,
  horizontal scroll in tables, no horizontal page scroll; resize the desktop side panel and
  confirm the grid reflows with the container.
- Dark mode: all widget types, legend and labels readable.
- Sync: two browsers on one account, create/edit/delete a dashboard on one, appears on the other
  within the poll interval; first-sync `keep_local` / `use_account`; logout wipes dashboards;
  an invalid synced config shows the "can't be displayed" state instead of crashing.
- AI: with a key set on the local backend, a prompt returns a previewable config; sample toggle
  off sends no rows (check the network request); 401 as guest/expired token; cancel works;
  a malformed/refused response shows the friendly error.
- Android: `npm run android`, confirm layout, scrolling vs drag, back button inside the editor.

## Open questions

- **Weeks start on**: Sunday or Monday for `week` buckets (the Diary's calendar convention
  should win; check `feat-diary.md`).
- **Cross-workspace dashboards** are out of scope (a dashboard belongs to one workspace, as the
  backend table is workspace-scoped).
- **Sharing/export** of a dashboard config as a file is included (Import/Export JSON); sharing
  between users is not.
- **Heatmap** semantics (day-by-hour vs calendar year) needs a decision before building that
  widget; it can ship after the other types without any contract change.
- **Rate limiting** the AI route is deferred on the backend; revisit if the free model's quota
  is exhausted, and surface 429/503 distinctly in the UI if the backend starts returning them.

## Docs to update when this ships

- `docs/changelog.md`: new entry at the top (per `CLAUDE.md`).
- `docs/feat-apps.md`: add Dashboards to the registry and layout sections.
- `CLAUDE.md`: add `dashboards` to the documentation list, the synced tables list, and a
  one-line note on the lazy route and the AI consent toggle.
- `docs/phase3-sync-plan-from-be.md`: add the `dashboards` entity to the contract.
- `docs/feat-theming.md`: the chart tokens.
- A "from-be" copy of the wire contract is **this file's Sync wiring section**; no separate
  file is needed unless the backend contract grows.

## New dashboard dialog

`NewDashboardDialog` (`components/dashboards/DashboardDialogs.tsx`) mirrors New workspace: a
Name field and a grid (3 columns on desktop, 2 on mobile) of starting points. Each preset
tile shows `PresetThumb`, a picture drawn from the preset's real config (a block per widget at
its grid position, coloured by widget kind); then a Blank tile and `AiGenerateTile` (listed first), the
shared violet cat tile, which hands over to `AiDashboardDialog` and is dimmed, with the
reason in the footer, when AI is unavailable. The grid scrolls and the buttons stay pinned.

**The Dashboards list page** uses the same tiles for its empty state (`PresetGallery`, one tap
creates from a preset, plus the AI tile) and shows a `PresetThumb` of the real config on each
dashboard row. On phones the toolbar buttons are full-width and equal, the intro is shorter and
the grid is two columns, with the AI tile first and spanning a full row (an odd tile count would leave a hole).
