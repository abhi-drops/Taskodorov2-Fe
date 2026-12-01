# AI templates, and AI Paw

"Generate with AI" builds a workspace template from a prompt via the backend's
`POST /ai/template` (contract: `feat-ai-templates-from-be.md`). Signed-in only, like the
dashboards' AI (`POST /ai/dashboard`, `feat-dashboards.md`). The visual system shared by both
(violet, the AI Paw mascot, the stage, the wait) is in `style-guide.md`, "AI surfaces".

## Flow

`AiTemplateDialog` (`common_logics/useAiTemplate.ts`): prompt (up to 500 characters) → the wait
(`AiWorking`: elapsed timer and Cancel via `AbortController`; the backend allows about 95 s)
→ the result (group and note counts, the group names as sticky chips, a Name field) → accept.
Regenerate has a 1.5 s cooldown.

- **Validation.** The response is round-tripped through `serializeTemplate` →
  `parseTemplateFile` (the same limits as an imported file); no groups is an error. Errors use
  `aiErrorMessage(err, 'template')` (`lib/api/dashboards.ts`, which takes a `subject`).
- **Entry points.** The Templates toolbar's **Generate with AI** (saves, then opens the
  editor); the New workspace dialog's violet AI tile (`AiGenerateTile`; saves a template *and*
  creates the workspace); the template editor's **Modify with AI** (sends `currentContent`;
  accepting replaces the content through `edit()`, the name is kept).
- **Unavailable** (signed out or offline): `useAiUnavailableReason`'s text, Generate disabled.
- **Prompt box.** The example chips (sticky-coloured, `aiExampleChipClass`) hide as soon as the
  user types, and the box grows from 3 to 6 rows. The dashboards dialog does the same.
- **Outside assistants.** Settings → AI → "AI Guides for other assistants" (off by default;
  `useExternalAiGuides`, Preferences `taskodoro.ai.externalGuides`) shows the old AI Guide flow
  (download a guide, have an assistant write the file, import it) in Templates, Dashboards and
  New workspace; the dialog also offers "Use the AI Guide instead" when it is on. See
  `feat-templates.md`, "AI Guide".

## What each state looks like

| State | Template dialog | Dashboards dialog |
|---|---|---|
| Prompt | `AiStage` (violet stage, "Ready when you are"), the cat lifting a giant screwdriver | same |
| After an error | the same stage, "Oops", the sock clip, the error under the prompt box | same |
| The wait | `AiWorking`: stage ("Paw is on it", elapsed chip), the current step, a four-segment progress bar, Cancel; the cat stirs a potion | same, with its own step labels |
| Result | the big `AiStage` ("Done!", the cat zoomed and cropped by a negative bottom margin), then Name and the summary | the compact `AiResultHeader` (a small tile, "Done!", Name), so the wide preview gets the room |
| Regenerate failed | the stage switches to "Oops" and the sock clip, the error shows under it | same |

The progress bar's steps advance every 15 s from elapsed time only, not real progress; past the
last one the message reads "Still working, almost there".

## Usage limit

Accounts get a weekly cap on generations (`AiQuota`, read from the server; `limit: null` =
unlimited). Both dialogs show the remaining count via `useAiQuota` and disable Generate once
`used >= limit`; a `429` shows the reset time. Contract: `feat-ai-limits-from-be.md`.

## AI Paw (the mascot)

A ginger cat in sunglasses and a red headband with a big golden spark, on every AI surface.
`components/ui/AiPaw.tsx`: `state` = `workout | thinking | brewing | success | fail | usage | head`.

- **Art.** `design/ai-paw/character-sheet.png` is the source (generated in Google Flow; check
  its terms before a commercial release, and make sure the visible watermark never ships).
  Each state is a Flow video kept in `design/ai-paw/*-source.mp4`, cropped, keyed against its
  background colour (shadow included) and encoded as an animated WebP with transparency in
  `src/assets/ai-paw/` (about 0.7-1.1 MB each). Bitmaps, not SVG, so they don't recolour for
  themes, which is fine on the violet stage. The recipe for adding or redoing one is in
  `style-guide.md`.
- **Looping states.** `workout` and `brewing` are plain **forward** loops: each is cut between
  two frames of the clip that nearly match (found by comparing frames), so it repeats without a
  visible jump and nothing runs backwards (reversed bubbles and sweat drops looked wrong).
  `thinking` (paw on chin; also the New workspace and New dashboard AI tiles, cropped to the
  upper body) is still a ping-pong (forward, then backward), which suits its small motion. On
  phones the tile shows the `head` still, which bobs with CSS (`ai-paw-bob`).
- **`usage`.** The cat lounging on a sofa, tossing a golden spark between paws (Settings → AI
  usage card). One forward loop for every tier and any uses left, so it carries no count or
  mood; the spark is a solid prop the whole time (no pop-in), which is what makes it loop.
- **Play-once states** (`success`, `fail`) have loop count 1: they play once and stay on their
  last frame. `success`: a golden card rises out of the cauldron, the shades come off,
  thumbs-up. `fail`: a sock goes in and is spat back onto his forehead.

### Gotcha: a loop-once WebP replays only once per URL

The browser shares one decoded copy per URL and leaves a finished loop-once image on its last
frame, so a second `<img>` of the same URL (a regenerate, or reopening the dialog) jumps
straight to the end. `AiPaw` therefore fetches the bytes once (`ui/aiPawPreload.ts`; `AiWorking`
preloads both clips while the user waits) and gives each showing its own object URL
(`useFreshUrl`), which always starts from the first frame. Until the URL is ready it renders an
empty box. Looping WebPs don't need any of this.

## Files

`lib/api/templates.ts`, `common_logics/useAiTemplate.ts`, `common_logics/useExternalAiGuides.ts`,
`components/AiTemplateDialog.tsx`, `AiStage.tsx`, `AiWorking.tsx`, `AiResultHeader.tsx`,
`AiGenerateTile.tsx`, `ui/AiPaw.tsx`, `ui/aiStyles.ts`, `ui/aiPawPreload.ts`.
