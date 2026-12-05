# Edge Function Surface — Recommended Changes (Appendix B)

Companion to `edge-function-inventory.json` (caller-flow amendment). Non-blocking: these are recommendations only, no code was changed. Triage as you see fit. Effort is rough: S = under a day, M = a few days, L = a week+.

Counts across 131 functions: **59 single-call**, **34 multi-call**, **38 internal-only**.

---

## 1. Multi-call flows the server could collapse into one call

**Problem.** Whatever replaces the browser as caller inherits every step the browser drives today. 34 capabilities require the caller to orchestrate 2+ calls, and in most cases nothing about the sequence needs to live client-side.

### 1a. Generate → upload → insert (the biggest one)

- **Affected:** `generate-image`, `edit-image`, `generate-video`, `morph-image`, `upscale-image`, `generate-avatar-video`, and by extension every Creator-family tool that calls `saveOutputToLibrary`.
- **Today:** function returns a URL (often a `data:` URI) → client uploads to storage → client inserts into `user_images` / `user_videos`. Close the tab mid-flight and the asset is lost.
- **Change:** have each generator finish the job server-side by calling the existing `add-to-library` contract internally, and return the `{source_table, source_id, url}` triple. Client keeps working unchanged; headless callers get persistence for free.
- **Effort:** M (one shared helper + N call sites; `add-to-library` and the idempotency indexes already exist).

### 1b. Start → poll pairs

- **Affected:** `generate-image`/`check-image-status`, `generate-video`/`check-video-status`, `generate-avatar-video`/`check-avatar-video-status`, `generate-suno-music` & `generate-suno-lyrics`/`check-suno-status`, `gamma-generate`/`gamma-status`, `train-lora`/`check-lora-status`, `chat-completion-init-v2`/`chat-completion-status`.
- **Today:** seven separate poll functions, seven different response shapes, seven different token names (`requestId`, `taskId`, `jobId`, `generationId`, `loraId`, plus Suno's `data.data.response.text`).
- **Change:** one job envelope — `{job_id, status, progress, result, error}` — and one `job-status` function keyed by `job_id`, with the per-provider poll functions kept as internal implementations. Callers then learn one pattern instead of seven.
- **Effort:** L if done everywhere; M if the envelope is added alongside the existing fields and old ones are deprecated later.

### 1c. Upload-then-process

- **Affected:** `process-document`, `process-kb-document`, `train-lora`, `upscale-image` (local-file path).
- **Today:** the caller must know the bucket name, upload, then pass a path. `process-kb-document` additionally requires the caller to insert the `documents` row itself before calling.
- **Change:** accept a direct upload (multipart or base64) as an alternative to `filePath`, and let `process-kb-document` create its own row when `documentId` is absent.
- **Effort:** M.

### 1d. Save-before-export

- **Affected:** `export-ebook`, `export-ebook-pdf`, `export-ebook-docx`, `export-ebook-epub`, `translate-ebook`, `export-coloring-book-pdf-v2`.
- **Today:** the client must persist the project (`ensureSavedBook`) to obtain a `bookId` before it can export; the coloring-book path additionally requires in-browser image compression before the POST.
- **Change:** accept an inline project payload as an alternative to `bookId`, and move image downsizing server-side (the `convert-image-jpeg` Wasm path already exists).
- **Effort:** M.

### 1e. Two-step content chains

- **Affected:** `generate-infographic` (needs `generate-infographic-content` first), `create-lovable-app` (needs `generate-app-prompt` first), `analyze-scraped-content` (needs `scrape-webpage` first), `generate-landing-page-from-lead-magnet` (needs a saved lead magnet, then a client DB insert), `generate-personas` (three sequential calls accumulating `previousPersonas`).
- **Change:** add a one-shot wrapper per capability that accepts the raw input and runs the chain server-side. Keep the primitives exposed for callers that want the intermediate result.
- **Effort:** S–M per chain.

---

## 2. Response shapes that can't back a UI card

**Problem.** A card needs a stable identity (what was created, where it lives) plus a display handle. Most functions return only a bare payload, so a headless caller cannot link to, re-open, or de-duplicate the thing it just made.

- **Affected:** essentially every generator except `add-to-library`. Examples of divergence in a single family: `generate-vector` returns `{image:{url,file_name}}`, `generate-hero-image` returns `{image}`, `generate-image` returns `{imageUrl}` or `{status,requestId}`, `generate-coloring-page` returns `{imageUrl,prompt}`.
- **Change:** every function that persists anything returns `resource: {source_table, source_id, url}` alongside its existing payload — `add-to-library` is the reference implementation. Additive, so nothing breaks.
- **Effort:** S per function, M in total.

---

## 3. Outputs that persist to no table

**Problem.** The result exists only in the browser tab that requested it. Nothing to link to, nothing to show in a library, nothing for an agent to hand back.

- **Affected:** `generate-vector`, `generate-hero-image`, `generate-laptop-mockup`, `generate-book-cover`, `image-to-coloring-page`, `generate-coloring-page`, `generate-voice-profile`, `translate-text`, `transcribe-audio`, `voice-to-text`, `image-to-prompt`, `research-pain-points`, `research-target-audience`, `generate-hire-posting`, `generate-funnel-blueprint` (partially).
- **Change:** decide per family whether the output is a durable asset or a throwaway. For the durable ones (vectors, covers, mockups, coloring pages), route through `add-to-library` server-side. For the ephemeral ones, mark them explicitly so nobody expects a resource identifier back.
- **Effort:** S per function once 1a lands.

---

## 4. Inconsistent input naming

**Problem.** The same concept has different parameter names across sibling functions, so no caller can generalize.

- Prompt/instruction text: `prompt`, `text`, `content`, `processedContent`, `userMessage`, `queryText`, `script`, `instructions` — spread across the generation and chat families.
- Image input: `image`, `images`, `imageUrl`, `imageData`, `image_data`, `filePath`, `imagePaths`.
- Identity: `userId` passed explicitly in some (`migrate-base64-images`), derived from JWT in others.
- Casing is mixed: `image_data` and `email_id` (snake) vs `imageUrl` and `styleId` (camel) — sometimes within one family.
- **Change:** publish a small parameter vocabulary (`prompt`, `input_image`, `input_file`, `options`) and accept the new names as aliases while keeping the old ones. Never pass `userId` from the caller; always derive from the JWT.
- **Effort:** M (alias layer is mechanical; the ban on caller-supplied `userId` is also a security tightening).

---

## 5. Divergent error and auth patterns

- **Problem A — error shape.** Some functions return HTTP 200 with `{error: "..."}`, some return 4xx/5xx with `{error}`, some throw and surface a Supabase FunctionsHttpError, and the polling functions encode failure inside `status`. A caller can't tell success from failure generically.
  **Change:** always `{ok: boolean, error: {code, message}}` with a correct HTTP status. **Effort:** M.
- **Problem B — timeouts pushed to the caller.** `create-lovable-app` (120s), `transcribe-audio`, and several generators are raced against client-side timers; on timeout the work may still complete server-side with no way to recover the result. **Change:** convert long operations to the job envelope from 1b so a timeout is recoverable. **Effort:** M.
- **Problem C — ownership enforced by hand.** Nearly every function uses a service-role client and checks ownership in handler code (or, in a few cases, not at all); only `add-to-library` runs its writes through a user-scoped client and lets RLS decide. **Change:** default to a user-scoped client; reserve service-role for genuinely cross-tenant work. **Effort:** L, but it retires a whole class of IDOR risk.

---

## 6. Dead and dormant surface

Worth deciding on before they get declared as tools.

- **No caller anywhere (client or server):** `chat-completion-init`, `chat-completion-worker`, `generate-content`, `export-coloring-book`, `generate-style-thumbnails`, `realtime-voice-chat`, `compare-email`, `rewrite-email`, `update-user-password`, `create-user-with-invite`, `admin-send-password-reset`, `send-password-reset-email`.
- **Whole billing surface unwired:** `check-subscription`, `create-checkout`, `customer-portal` have zero references in `src/` (`stripe-webhook` is a live receiver). Either the entitlement path runs elsewhere or this is genuinely dead.
- **Known-broken:** `late-cancel-post` and `late-edit-post` carry ReferenceErrors and are dead in production despite having live client call sites — the client believes these work.
- **Change:** delete or explicitly quarantine; do not declare dormant functions as tools. Fix the two Late functions or hide their UI affordances. **Effort:** S.

---

## 7. Classification judgement calls (yours to overrule)

- `fix-clone-thumbnail` — a single self-contained call, but it only ever fires inside the `check-lora-status` → `fetchLoras` reconciliation loop. Tagged multi-call for that reason; single-call is defensible.
- `migrate-base64-images` — tagged multi-call because the library page must refetch after it reports `migrated > 0`. It is really a maintenance sweep riding on a page load.
- `check-lora-status` — tagged multi-call: no `job_id` is passed, it sweeps all of the user's LoRAs and the client re-queries the table afterwards. Unlike the other poll functions it isn't a pure status read.
- Refine-style actions (`generate-email`, `generate-vsl-script`, `generate-youtube-script`) — tagged single-call: refinement is optional and re-runnable, not a required second leg.
- `analyze-competitor-email` and `auto-analyze-emails` — tagged single-call, but both are fire-and-forget: the UI learns the outcome from table queries, not from the response. If the "capability" is defined as *seeing the analysis*, they are multi-call.
- Poll functions (`check-image-status`, `check-video-status`, `check-avatar-video-status`, `check-suno-status`, `gamma-status`, `chat-completion-status`) — tagged internal-only because they serve no capability alone. They are still callable and still need declaring if you expose the job envelope.
