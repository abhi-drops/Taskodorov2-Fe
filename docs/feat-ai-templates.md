# AI templates

"Generate with AI" builds a workspace template from a prompt via the backend's
`POST /ai/template` (contract: `feat-ai-templates-from-be.md`). Signed-in only, like
dashboards' AI.

- **Flow** (`AiTemplateDialog`, `useAiTemplate`): prompt (≤ 500 chars) → loading with
  elapsed timer and Cancel (`AbortController`; the backend allows ~95 s) → preview (thumb,
  group/note counts) → accept. Regenerate has a 1.5 s cooldown.
- **Validation:** the response is round-tripped through `serializeTemplate` →
  `parseTemplateFile` (same limits as an imported file); no groups = an error.
- **Entry points:** Templates toolbar (saves, opens the editor), New workspace's dashed tile
  (saves a template *and* creates the workspace), and the template editor's **Modify with
  AI** (sends `currentContent`; accept replaces the content through `edit()`, name kept).
- **Unavailable** (signed out/offline): `useAiUnavailableReason` text, Generate disabled.
- **Outside assistants:** Settings → AI → "AI Guides for other assistants" (default off)
  shows the AI Guide flow in Templates, Dashboards and New workspace; the dialog also
  offers "Use the AI Guide instead" when it's on.
- Errors: `aiErrorMessage(err, 'template')` (`lib/api/dashboards.ts`).

## AI Paw (the AI mascot)

A ginger cat in sunglasses and a red headband with a big golden spark, used by every generation
dialog (`AiTemplateDialog`, the dashboards' `AiDashboardDialog`) and the New workspace tile.

- **Art:** `design/ai-paw/character-sheet.png` (generated in Google Flow; check its terms
  before commercial release) is the source. Each state is a Flow video in `design/ai-paw/*-source.mp4`,
  cropped, background-keyed (including its shadow) and encoded as an animated WebP with
  transparency in `src/assets/ai-paw/`. Not SVG: they are bitmaps, so they don't recolour for
  themes, which is fine on the violet stage and white surfaces.
- **Component:** `components/ui/AiPaw.tsx`, `state` = `workout | thinking | brewing | success |
  fail | head`, size via a height class. `head` is a still that bobs with CSS (`ai-paw-bob`).
- **States:** `workout` (lifting a giant screwdriver; prompt form, ping-pong loop), `thinking`
  (paw on chin; the New workspace tile, ping-pong loop), `brewing` (stirring a teal potion;
  loading, ping-pong loop), `success` and `fail` (play once, see below), `head` (mobile tile).
  The ping-pong loops play forward then backward from one clip so there is no seam; each is
  roughly 0.7-1.1 MB and loaded only when its state shows.

## The dialog stage (`AiStage`), result header and loading card (`AiWorking`)

The wide dashboards dialog's result view does not use the big stage: `components/AiResultHeader.tsx` is a small violet
tile (the play-once clip, cropped) beside a "Done!" / "Oops" label and the Name field, so the
preview gets the room (that dialog is wide and showed a mostly empty banner). The narrower template dialog keeps the big `AiStage` (cropped, "Done!" / "Oops") above the Name field, which looked better there.

The prompt form and the waiting view open with `components/AiStage.tsx`: the violet
patterned stage with a yellow label ("Ready when you are", "Paw is on it", "Done!", "Oops"). The
example-prompt chips are sticky-note coloured (`aiExampleChipClass`, `ui/aiStyles.ts`).

Both generation dialogs show `components/AiWorking.tsx` while waiting: a violet stage (the
tile's pattern, `ui/aiStyles.ts`) with the brewing cat, a "Paw is on it" label and an elapsed
timer, the current step in words, a four-segment progress bar with a label under each segment (done = sticky colour and a
check, current = a sliding violet bar, upcoming = empty) and Cancel. The steps advance every
15 s from elapsed time only, not real progress; past the last it says "Still working".

## Result animations (play once)

`success` and `fail` are one-shot animated WebPs (loop count 1: they play once and stay on
their last frame) from `design/ai-paw/success-source.mp4`
(the brew works: a golden card rises, shades off, thumbs-up) and `fail-source.mp4` (a sock
goes in and is spat back onto his forehead). Success shows on the result view; fail on the
prompt form after an error and on the result view when Regenerate fails. **Gotcha:** the browser
keeps one decoded copy per URL and leaves a finished loop-once image on its last frame, so a
second `<img>` of the same URL would not replay. `AiPaw` therefore fetches the bytes once
(`ui/aiPawPreload.ts`, preloaded by `AiWorking` while waiting) and gives each showing its own
object URL (`useFreshUrl`), which always starts from the first frame. No idle or looping pose remains for them.
The result summary is the group names as sticky chips (first 6) plus counts.

Once the user types in the prompt box, the example chips are hidden and the box grows (3 to 6 rows), in both the template and dashboard dialogs.
