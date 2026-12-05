# FSAOS Gateway Bug Report — Revven Agent chat client

Reported by: Revven v2 app team (client integrates the FSAOS gateway SDK over token_stream subscriptions)
Date observed: July 28, 2026 (repeated over the preceding days)
Channel path: `/root/system/fractals/platform/accounts/ai-for-business/fractals/revven/accounts/santos-ditzler01-7128d3/members/santos-ditzler01-7128d3/chat/revven-agent`

We are seeing three related server-side issues. Client-side subscription handling has been audited (exactly one subscription per channel; unsubscribe verified), so these appear to originate in the gateway/kernel.

---

## Bug 1 — Duplicate delivery of the same token stream

**Symptom:** The same `token_stream` events for a single reply are delivered 2–3 times, sometimes offset in time, so a client that appends tokens naively renders interleaved/duplicated text, e.g.:

> "Found the conversation asset. It's a metadata pointer — the actual messFound the conversation asset. It's a metadata pointer — the actual messages are stored separately. Let me find them by source_id.ages are stored separately. Let me find them by source_id."

**Details:**
- All duplicated chunks carry the same `message_id` (example turn: `ecf40c9c-ad54-4fd2-a57a-c909c5223c75`).
- Duplicates include `token`, `thinking`, `tool`, and `tool_result` actions — the whole stream is replayed, not individual chunks.
- Replays seem correlated with gateway/websocket reconnects; a replay can begin while the original stream is still in flight.
- Client verified: one `subscribeToPath` per channel, unsubscribed on unmount; duplicates arrive on a single active subscription.

**Impact:** Any client must implement chunk-level dedupe to render coherent text.

---

## Bug 2 — Turn crashes mid-stream; `complete` event never sent

**Symptom:** A reply streams normally, then the stream goes silent and the terminal `{action: "complete"}` event never arrives. The client is left waiting indefinitely (spinner/cursor) until it refetches manually. On page refresh, the persisted reply is present — so the message was stored, but the stream was never terminated.

**Details:**
- Correlated with a server-side exception observed previously:
  `AttributeError: 'APIError' object has no attribute 'status_code'`
  (raised in the gateway's error-handling path — the handler for an upstream `APIError` accesses `.status_code`, which that exception class doesn't define, so the original error is masked and the turn's stream terminates without a `complete`).
- Sometimes the persisted assistant message is stored with **empty `message.content`**, with the actual reply text only present in a `text_block` activity child (see Bug 3).
- Example turn timeline (client console, UTC, message_id `ecf40c9c-…`): thinking/tool events flow from 20:33:27 to 20:35:01, then silence — no `complete` was ever received for that turn.

**Impact:** Clients cannot distinguish "still thinking" from "turn died"; we added a 30s/90s stall watchdog as a workaround.

**Ask:** Fix the `.status_code` attribute access in the APIError handler, and ensure a terminal event (`complete` or an explicit `error` action) is always emitted, even when the turn fails.

---

## Bug 3 — Reply stored with empty `message.content` (text only in `text_block` child)

**Symptom:** Occasionally the persisted assistant message has empty `content`; the reply body exists only as a `text_block` activity child under the message. Clients rendering `message.content` show a blank reply.

**Ask:** Either always populate `message.content`, or document that `text_block` children are the authoritative reply body.

---

## Bug 4 — `resolve` gaps for search clients (observed July 30, 2026)

We use `resolve` (member-scoped `_scope_path`, `include_schema: true`) to power in-app search over synced records. Issues:

1. **Backfilled records not searchable.** After a backfill for `coloring_book_projects`, a resolve for an exact title (`"jerome"`) returns `total_results: 0` — even though the agent can list the items in the account's `coloring_book_projects/` folder and the resolve `_scope_path` is that same account path. The items are stored with opaque names (`asset-2d317255`, …) while the human title only exists in `type_data.title`, which resolve apparently doesn't index. Ask: set the item name/description from the record's title during ingest/backfill, or include key `type_data` fields in the search index.
2. **Chat `message` results have `description: null`** — no snippet field, so clients must dig into `type_data.message` for display text.
3. **No thread-root reference on message results.** Replies only expose the root via path segments; a `root_message_id` field would allow reliable deep-linking.
4. **Ingest-unpacked conversation messages are inconsistent:** some messages of one unpacked conversation carry `metadata.source_kind/source_id`, others don't, forcing clients to group by path to dedupe.

## Bug 5 — Generated images have no fetchable URL (observed July 31, 2026)

When an agent generates an image (e.g. `nano-banana-image-gen` with `save_path` into the member's `space/`), there is no working URL to display it:

1. **The item's public URL is synthetic and 404s.** FSAOS composes it as `https://<registered client domain>/<relative path>` — e.g. `https://revven.com/accounts/.../space/jurassic-meteor-extinction.png-...-0.png`. Revven does not (and cannot reasonably) serve FSAOS-internal storage paths, so the link is dead.
2. **`resolve-asset` returns the same synthetic URL**, not a signed URL to the actual storage object.
3. **The tool result carries no URL at all** (`success: true` but no storage/signed URL in the payload), so clients have nothing to fall back on.

Net effect: the image bytes exist in FSAOS storage but are unreachable by the client. Ask (any one of these fixes it): return a signed storage URL from `resolve-asset`; include the storage URL in the generation tool's result; or add a file-download endpoint (see below).

## Missing capabilities (feature asks)

- Agent tools cannot fetch external URLs or read app-provided storage URLs (`ITEM_NOT_FOUND`), and there is no native attachment support — clients must inline file text and pass images as unusable URLs.
- No file-download endpoint for content stored in FSAOS.

## Suggested protocol improvement

Adding a monotonically increasing `sequence` number (per `message_id`) to `token_stream` events would let clients dedupe replays and detect gaps deterministically, instead of fingerprinting chunk text.

## Environment / notes

- Client currently pins `control_overrides: { brain_path: ".../claude-sonnet-5" }` on sends as a workaround for turn crashes on the default brain.
- Happy to provide more client-side logs or a screen recording on request.
