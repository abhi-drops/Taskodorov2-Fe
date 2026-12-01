# Backend contract: `POST /ai/template`

For `Taskodoro-Be` (implemented there; see `docs/feat-ai-templates.md`). This is the frontend's copy of the wire contract. It generates a workspace template from a prompt using the same OpenRouter/Nemotron setup as `POST /ai/dashboard`, so it reuses `aiErrorMessage` and the `api` client in `src/lib/api/dashboards.ts`.

**Ship order: deploy the backend first, then release the frontend.** No migration or new secret is needed.

## Request

Auth required (`Authorization: Bearer <jwt>`). Body <= 40,000 chars.

```ts
{
  prompt: string            // 1-500 chars
  currentContent?: TemplateContent  // an existing template to modify; sent as data, never as instructions
}
```

## Response `200`

```ts
{ name: string, content: TemplateContent }   // TemplateContent = src/types/template.ts
```

`content` is already sanitised server-side with the same rules as `parseTemplateFile`: unknown enums fall back to defaults, notes without a title are dropped, dangling `onCheckMoveToKey` / `completedGroupKey` are cleared, limits apply (50 groups, 200 notes/group, 200 list items, 2000 chars/text, name <= 200), and every group/note `key` is regenerated (`g1..`, `n1..`). It is a trusted shape but still LLM output: the client should preview it, and may run it through its own `parseTemplateFile`-style check before saving.

Nothing is stored by the backend. To keep the result, save it as a user template (`builtinId: null`) and let `POST /sync` round-trip it like any other template.

## Errors

Bodies are `{ error }`, not `{ message }` (so `ApiError.message` is only the generic "Request failed (N)"; read `err.body.error`, as `aiErrorMessage` does).

| Status | Meaning |
|---|---|
| 400 | bad JSON, bad `prompt` length, or `currentContent` not an object |
| 401 | missing/expired token |
| 413 | body too large |
| 502 | model could not produce a template with groups, even after one retry; suggest rephrasing |
| 503 | upstream failure/timeout, or AI not configured |

There is no rate limit server-side yet. Calls take roughly 10-70 s depending on the reasoning setting (95 s hard deadline), so show a progress state and support cancelling with an `AbortSignal`.

## Frontend to-do

- Add `templateApi.generate(payload, token, signal)` next to `dashboardApi` in `src/lib/api/` (`api.post<{ name: string; content: TemplateContent }>('/ai/template', ...)`). Reword the 502 message in `aiErrorMessage` per feature, or parameterise it.
- Add the UI: a prompt box (e.g. in the "New workspace" dialog next to **Generate with AI**), preview of the result, then save as a template (and optionally create the workspace).
