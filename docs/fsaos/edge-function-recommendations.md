# Edge-function surface: recommendations appendix

Non-blocking. Written while reading all 131 handlers for the tool-declaration inventory.
No code changes were made. Format per item: **problem → affected functions → proposed change → effort**.

---

## A. Response-shape drift

### A1. No resource identifier on the returns that create resources
**Problem.** Most functions that write a row return only `{success:true}` or a bare payload, so a card has nothing to link to. `add-to-library` is the only function that returns the full triple.
**Affected.** `analyze-competitor-email` (writes 2 tables, returns `{success:true}`), `analyze-funnel-page`, `analyze-optin-page`, `analyze-landing-page`, `analyze-my-email`, `track-offer` (returns `offer_id` but no table), `generate-hire-posting` (`postingId` only), `translate-ebook` (`newBookId` only), `create-memory-summary` (`memoryId` only), `publish-landing-page`, `generate-funnel-blueprint`, `generate-logo` (`savedImageId` only), `handle-form-submission`.
**Change.** Add `resource: { source_table, source_id, url }` to every response that creates or updates a row, matching `add-to-library` exactly. Keep the existing keys so nothing breaks.
**Effort.** Cross-cutting, but mechanical — roughly one line per function plus a shared `resourceRef()` helper in `_shared`.

### A2. One endpoint, two response envelopes
**Problem.** The response shape changes based on an optional input, so no single schema describes it.
**Affected.** `generate-email` (refine path returns `{email}`, fresh path returns the object at top level — the worst case), `generate-landing-page-copy` (`generatedCopy` is a full object or one section), `get-realtime-token` (`sdp` vs `client_secret`), `generate-image` (sync `{imageUrl}` vs async `{status, requestId}` depending on model).
**Change.** Always return the same top-level keys, with unused ones null. For `generate-image` specifically, always return the async envelope and let fast models complete immediately.
**Effort.** One-function each, except `generate-image` which is one-function but large.

### A3. Provider passthrough as the public contract
**Problem.** The response is whatever the vendor sent, so the declaration would be pinned to a third party's schema.
**Affected.** All 8 `late-*` functions, `generate-suno-lyrics`, `generate-suno-music`, `check-suno-status` (`{code, data}`), `scrape-webpage` (`{data}`), `late-connect-account`, `late-schedule-post`.
**Change.** Wrap in a Revven envelope: `{ ok, data, error }`, mapping provider fields explicitly.
**Effort.** One-function each; cross-cutting as a policy for the `late-*` family.

### A4. Binary/stream responses with no JSON option
**Problem.** These return file bytes or SSE, so an agent gets no identifiers and often cannot use the result at all.
**Affected.** `export-ebook`, `export-ebook-pdf`, `export-ebook-docx`, `export-ebook-epub`, `export-coloring-book`, `export-coloring-book-pdf-v2`, `export-kb-content`, `generate-chapter` (SSE), `chat-completion` (SSE), `tools-guide-chat`, `lead-magnet-chat`, `serve-landing-page`.
**Change.** Add an opt-in `{ deliver: "url" }` mode that uploads the artifact to storage and returns `{ url, source_table, source_id }`. Add `{ stream: false }` to the SSE functions so an agent can get one JSON body.
**Effort.** One-function each; cross-cutting as a standard.

---

## B. Input-schema inconsistency

### B1. The same concept under four names
**Problem.** The agent and the form-builder pay for each of these forever.
- text input: `prompt` (`generate-image`, `generate-vector`), `original_prompt` (`transform-prompt`), `text` (`translate-text`, `generate-embedding`), `content` (`generate-infographic-content`, `late-edit-post`), `inputText` (`gamma-generate`), `query` (`search-knowledge-base`), `queryText` (`chat-memory`).
- record id: `email_id` vs `myEmailId`, `competitor_id` vs `funnel_page_id` vs `projectId` vs `bookId` vs `kbId` vs `documentId` vs `loraId` — snake_case and camelCase mixed within the same feature area (`analyze-competitor-email` vs `analyze-my-email` are twins with different casing).
- variant selector: `model`, `mode`, `format`, `formatMode`, `textMode`, `generationMode`, `styleId`.
**Change.** Publish a naming standard (`prompt`, `id`/`<entity>_id` in snake_case, `mode`) and apply it to new functions; for existing ones accept both names for one release, then drop the alias.
**Effort.** Cross-cutting. Cheap per function (destructure with a fallback), expensive only in coordination.

### B2. Open-ended bodies that cannot be schematised
**Affected.** `generate-suno-music` forwards arbitrary extra params to KIE.ai; `generate-content-calendar`, `generate-email`, `generate-newsletter`, `generate-vsl-script` take whole opaque `project` objects with no declared inner shape.
**Change.** Declare the inner object shapes for the `project`-style inputs (they are stable in the client code) and close `generate-suno-music` to an explicit list.
**Effort.** One-function each.

### B3. Legacy aliases still live
**Affected.** `transcribe-audio` (`formatOutput` boolean alongside `formatMode` enum), `generate-coloring-page` (accepts `loraUrl` then silently ignores it — the agent will believe the LoRA applied).
**Change.** Drop `formatOutput`; either honour or reject `loraUrl` rather than warning to a log nobody reads.
**Effort.** One-line each.

---

## C. Persistence gaps (the generate-vector class)

**Problem.** Output exists only in the response — nothing to card, open, or mirror. If the client does not save it, it is gone.
**Affected, media.** `generate-vector`, `edit-image`, `upscale-image`, `generate-hero-image`, `generate-infographic`, `generate-laptop-mockup`, `generate-lead-magnet-image`, `generate-coloring-page` and `image-to-coloring-page` (bucket object, no DB row), `late-schedule-post` (real post created, no Revven row).
**Affected, text.** `research-pain-points`, `research-target-audience`, `rewrite-email`, `generate-personas`, `generate-vsl-script`, `generate-newsletter`, `generate-content-calendar`, `generate-lead-magnet-content`, `generate-lead-magnet-multilingual`, `analyze-scraped-content`, `create-lovable-app`, `generate-app-prompt`, `transform-prompt`.
**Change.** For media, call `add-to-library` server-side at the end of the handler — the function, index, and idempotency already exist, so this is the cheap fix now. For text, the equivalent would be a single `save-artifact` function writing to one generic artifacts table; worth a product decision before building.
**Precedent worth copying.** `check-suno-status` already downloads and persists music server-side on the poll. Music therefore has no agent-mirroring gap, while images and video do. That asymmetry is the whole reason `add-to-library` was needed.
**Effort.** One-function each for media (a few lines with the helper). Cross-cutting plus a product decision for text.

---

## D. Job-pattern drift

**Problem.** Five different async idioms across the surface. Each one becomes a special case in the declarations.
1. `{jobId}` + a dedicated status function — `chat-completion-init-v2` → `chat-completion-status`. The best of the five: rich status with `progress_percent`, `partial_response`, `elapsed_seconds`, and self-healing of stuck jobs.
2. `{requestId, model}` + caller must echo submit-time params back — `generate-image`, `morph-image` → `check-image-status`; `generate-avatar-video` → `check-avatar-video-status`.
3. `{requestId}` **or** `{taskId}` depending on provider, plus echoed params — `generate-video` → `check-video-status`.
4. `{data:{generationId}}` — `gamma-generate` → `gamma-status`.
5. Re-invoke-until-`done:true` pagination — `migrate-base64-images`.
Plus terminal-state drift: `success` (image), `success` (video), `completed` (avatar), `completed` (chat).
**Change.** One envelope for all new async work — submit returns `{ job_id, status:"queued" }`; a single `job-status` function takes `{ job_id }` and returns `{ job_id, status: queued|running|succeeded|failed, progress, result, error }`, with the provider-specific params stored server-side at submit rather than echoed by the caller. Retrofit the three image/video checkers behind it.
**Effort.** Cross-cutting. The single highest-leverage change for the declaration programme — it collapses roughly a dozen special cases.

**Also worth flagging:** long sync functions that should be jobs — `generate-funnel-blueprint` (5 sequential gemini-2.5-pro calls with delays), `translate-ebook` (sequential per-chapter, no resumability), `process-kb-document` (has a `phase` param implying a state machine but runs straight through), `regression-test`, `generate-style-thumbnails`, `generate-lead-magnet-image` (60s inline poll of an async backend).

---

## E. Error-shape drift

**Problem.** An agent cannot decide what to do next from most error responses.
**Affected patterns.**
- Silent success masking failure: `generate-lead-magnet-image` always returns 200, substituting a gradient, with only a `fallback` flag; `chat-completion-title` always returns 200; `chat-memory` always returns 200 with `mode`/`fallback`; `check-model-availability` fails open to `available:true`.
- Misleading messages: `update-user-email` reports every Admin API failure as "email already in use"; `generate-content-calendar`'s "Insufficient credits" means Anthropic billing, not Revven credits — an agent will tell the user the wrong thing.
- Wrong status codes: `process-document` returns 403 for auth failure; `late-disconnect-account` returns 400 for server errors.
- Bare 500s with a raw provider string: most of the `analyze-*` family, `scrape-webpage`.
**Change.** Standardise on `{ error: { code, message, retryable, remedy } }` where `code` is a stable enum (`TIER_REQUIRED`, `QUOTA_EXCEEDED`, `PROVIDER_UNAVAILABLE`, `INVALID_INPUT`, `NOT_FOUND`, `FORBIDDEN`). `add-to-library`'s `TIER_REQUIRED` is the existing precedent. Note this is the same class of bug as the `PROVISION_IN_PROGRESS` bounce: a 2xx body meaning "not actually done".
**Effort.** Cross-cutting, via a shared `errorResponse()` helper; one-line adoption per function.

---

## F. Things you would not see from your side

### F1. `auto-analyze-emails` is not scoped to the caller — **highest-severity finding**
Auth is verified, then the query selects `is_analyzed = false` across **all** `competitor_emails` regardless of owner. Any logged-in user polling the UI can trigger analysis of another tenant's emails, writing to their tables and spending AI budget against them. This is independent of the declaration work and I would fix it first.
**Effort.** One-line (add the user scope to the select).

### F2. `late-get-accounts` lets a caller claim accounts they did not connect
`registerNewForPlatform` upserts matching accounts into `user_connected_accounts` as owned by the caller with no OAuth state verification — it trusts a client-supplied platform name plus timing.
**Effort.** One-function (verify against the connect flow's state token).

### F3. Two `late-*` functions are dead on arrival
`late-cancel-post` and `late-edit-post` both `console.log` an undefined `user.id` (only `claimsData` exists) before calling the provider, throwing a ReferenceError. Both are always 500. Users cannot cancel or edit scheduled posts at all today.
**Effort.** One-line each. Worth shipping regardless of the freeze.

### F4. `convert-image-jpeg` has no auth while holding the service-role key
Anyone can POST a URL and make it fetch and convert. It *is* used, but only indirectly through `_shared/jpeg-cache.ts` from the ebook exporters, so a caller grep makes it look dead. Should be service-only.
**Effort.** One-line.

### F5. Twenty functions appear unused
`chat-completion-init`, `chat-completion-worker`, `realtime-voice-chat`, `backfill-kb-embeddings`, `export-coloring-book` (v2 superseded it), `generate-content`, `generate-style-thumbnails`, `compare-email` (also a stub — its "benchmark" is five hardcoded constants), `rewrite-email`, `generate-landing-page-from-lead-magnet`, `generate-lead-magnet-multilingual`, `admin-send-password-reset`, `send-password-reset-email` (duplicates of each other), `create-user-with-invite`, `update-user-password`, `check-subscription`, `create-checkout`, `customer-portal`, `vacuum-user-images`, `fsaos-invoke-test`.
Recommend a triage pass: delete the superseded ones (`chat-completion-init`/`-worker`, `export-coloring-book`, `fsaos-invoke-test`), keep the ops tools with a comment, and check the billing four — if `create-checkout`/`customer-portal`/`check-subscription` really have no callers, something else is handling billing and that is worth knowing.
**Effort.** One-line each to delete; a short investigation for the billing group.

### F6. Auth is implemented five different ways
`_shared/auth.ts verifyUser` (the intended path), manual `admin.auth.getUser`, `getClaims`, anon-client-with-caller-JWT (relies on RLS — the *best* pattern, used by `add-to-library`, `chat-completion-status`, `export-ebook`), and shared-secret-in-body (`backfill-kb-embeddings`). Many functions have `verify_jwt=false` at the gateway with manual enforcement inside, so a missed check fails open rather than closed.
**Change.** Standardise on the user-scoped-client pattern so RLS is the enforcement point, not handler code.
**Effort.** Cross-cutting; per-function it is a small change but touches security, so it should be staged.

### F7. Duplicate and near-duplicate functions
`admin-send-password-reset` / `send-password-reset-email`; `voice-to-text` / `transcribe-audio`; `export-coloring-book` / `export-coloring-book-pdf-v2`; `chat-completion-init` / `-init-v2` and both workers. Two Firecrawl keys (`FIRECRAWL_API_KEY` and `EBOOK_FIRECRAWL_API_KEY`) for one vendor.
**Effort.** One-function each to consolidate.

### F8. Three drifting sources of truth about the tool surface
`tools-guide-chat`'s system prompt hardcodes all 23 tools and their tier requirements; `regression-test` hardcodes a "critical functions" list; and now this inventory. They already disagree. Whichever becomes canonical, the other two should read from it.
**Effort.** One-function once the registry exists.

### F9. Unmetered third-party spend
`scrape-webpage` (Firecrawl), `get-heygen-voices` (paginates 10 pages per call, no cache), `upscale-image`, and most of the `analyze-*` family log no usage at all. Any of these becoming an agent-callable tool turns an unmetered endpoint into an automated one.
**Change.** Add `logAIUsage`/equivalent before declaring any of them.
**Effort.** One-line each.

### F10. Signed URLs will rot in FSAOS
`gamma-status` returns a 24-hour signed URL from a private bucket. Anything mirrored from it will break the next day. Same class of issue as the provider URLs behind the 111-of-12,310 storage-hosted video figure from the dedupe survey.
**Change.** Mirror to a stable public path at save time, or re-sign on read.
**Effort.** One-function.

---

## Suggested triage order

1. **Fix regardless of the freeze:** F1 (cross-tenant analysis), F3 (two broken `late-*` functions), F4 (unauthenticated `convert-image-jpeg`), F2 (account claiming).
2. **Standards for new functions only, zero migration cost:** D (job envelope), E (error shape), A1 (resource identifier), B1 (naming).
3. **Quick wins once the freeze lifts:** A1 on the dozen functions that already write rows; C for media via the existing `add-to-library`.
4. **Needs a decision from you:** C for text output (new artifacts table), A4 (`deliver:"url"` mode on exporters), F5 (deletion list).
