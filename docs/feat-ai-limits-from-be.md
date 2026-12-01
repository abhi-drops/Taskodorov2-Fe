# Backend contract: AI usage limits

For `Taskodoro-Be` (implemented there; see `docs/feat-ai-limits.md`). This is the frontend's copy of the wire contract. It applies to both `POST /ai/dashboard` and `POST /ai/template`.

**Ship order: deploy the backend first (run `npm run db:migrate:prod` for migration `0007`), then release the frontend.** No new secret is needed. Until the frontend ships, old clients just see the new `429` as a generic failure.

## Rules

- AI features need a signed-in account (already enforced: `Authorization: Bearer <jwt>`). Signed-out users should see a sign-in prompt instead of the AI UI, not a failing request.
- Default limit: **5 successful generations per rolling 7 days** per account (not a calendar week).
- Accounts with an `unlimited` plan (testers, set by hand in the DB) have `limit: null`.
- A use is only consumed by a successful generation. Upstream failures (`503`) and unusable output (`502`) are refunded.
- A future subscription plan will change `plan` / `limit` on the same quota object; the client should read these values and never hardcode `5`.

## Quota object

```ts
type AiQuota = {
  plan: string               // 'free' | 'unlimited' | future: 'pro'
  limit: number | null       // null = unlimited
  used: number               // generations in the last 7 days
  resetsAt: string | null    // ISO time the oldest counted use ages out (one slot frees); null if used = 0
}
```

## Changes to existing endpoints

- `POST /ai/dashboard` `200`: now `{ config, quota }`.
- `POST /ai/template` `200`: now `{ name, content, quota }`.- `quota` reflects usage *after* this generation, so the UI can update its counter without another call.

## New endpoint: `GET /ai/usage`

Auth required. Does not consume a use.

```ts
// 200
{ quota: AiQuota }
```

Call it when opening an AI dialog to show "N of 5 left this week" (`limit - used`; hide the counter when `limit` is `null`).

## New error: `429`

```ts
// 429
{ error: 'weekly AI limit reached', quota: AiQuota }
```

- Check `err.status === 429` in `aiErrorMessage` (`src/lib/api/dashboards.ts`) and show something like "You've used all N AI generations for this week. More available <resetsAt>."
- Disable the generate button when `limit !== null && used >= limit`, using the last known quota.
- `401` is unchanged (missing/expired token); other errors (`400`, `413`, `502`, `503`) are unchanged.

## Frontend TODO

1. Add `AiQuota` type and `getAiUsage()` in `src/lib/api/dashboards.ts`; return `quota` from the dashboard and template calls.
2. Remaining-uses counter in the AI dashboard and AI template dialogs; refresh it from each response's `quota`.
3. `429` message in `aiErrorMessage`.
4. Gate AI entry points on being signed in.
