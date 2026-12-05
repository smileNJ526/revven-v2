---
name: FSAOS gateway SDK quirks
description: How the FSAOS SDK is wired in this app and cache-invalidation gotcha
---

- SDK (`@ai4b-team/fsaos-gateway-sdk`) is booted globally in `main.tsx` via `bootFsaos()` (`src/lib/fsaos.ts`), which sets `window.__FSAOS_CONFIG__` with an embed token exchanged from the Supabase session at `fsaos-mcp-gw-rust.fly.dev/auth/exchange`. Token exchange returns null if the user isn't linked — treat as "not connected", not an error.
- **Gotcha:** SDK hooks (`useChannelMessages`, `useAllChannels`, …) use the *app's* QueryClient via `useQueryClient()`, but the SDK's exported invalidate helpers (`invalidateChannelMessages`, etc.) target the SDK's *internal* singleton client — they're no-ops here. Invalidate via the app's client with a predicate on the query key (e.g. contains `"channel-messages"`).
- **Why:** app has its own `QueryClientProvider` in `App.tsx`; SDK query keys are namespaced under `"vfs"`.
- Sending an AI chat message = `createItem({ parent_path: channel.path, item_type: "message", type_data: { message, role: "user" } })` into a channel with `aiMode === "on"`; kernel generates the reply.
- Exchange endpoint requires an Origin header or `hostname` in the body (`MISSING_CLIENT_HOSTNAME` otherwise). `MINT_NO_SESSION` ("verify did not return a session", GoTrue `otp_expired`) = server-side minting bug: the gateway mints FSAOS sessions via a GoTrue magic-link generate+verify trick and the verify step fails — not fixable client-side; it means the user IS linked (otherwise `USER_NOT_LINKED`).
- Scope anchor must be the user's `account_path` from the exchange response, NOT the domain session's `scope_path` — members get PERMISSION_DENIED at domain scope. The exchange is also minted via a one-time link, so concurrent exchange calls race (`otp_expired`); single-flight them.
- The FSAOS migration sweep drops "Imported conversation" marker messages (metadata.source === "ingest-unpack", source_kind "conversation") directly into the member's AI channel — even freshly created ones. Filter them client-side when showing a chat.
- The kernel rejects primitive `create` for item_type "message" — use `gatewayCall("send-message", { channel_path, message, parent_message_id? })`. THREADS WORK: `parent_message_id` (exact spelling; probe rejected parent_id/thread_id/reply_to/paths) stores replies under the root, off the channel top level; fetch with get-channel-messages + parent_message_id. Sidebar chat list = top-level user messages (thread roots). Unverified: whether the agent replies inside the thread or top-level. Realtime doesn't reach embedded clients — poll (invalidate "channel-messages") for replies.
- gatewayCall posts to `/d/{hostname}` — the app's domain must be registered on the FSAOS dispatch side or session init 404s (expected on unregistered dev domains).
- **Gotcha 2:** when embedding the SDK directly (no FSAOS page runtime), every gateway call hangs forever unless you (a) `setCachedToken(jwt)` with the exchanged FSAOS JWT (the SDK's internal supabase client never sees the app session, and `embedToken` config is only used for WebSockets) and (b) `setScope(entry.scope_path)` after `initSession()` — `awaitAnchorReady()` never resolves otherwise. Both are done in `bootFsaos()`.

## Token streaming (verified working)
- `subscribeToPath(channel.path, cb)` over the SDK websocket delivers `token_stream` events: `{ action: "token"|"complete", event_type: "token_stream", name: "<token text>", message_id, path }` — the token text is in `name`, and `path` is the CHANNEL path.
- WS auth: `window.__FSAOS_CONFIG__.embedToken` MUST be the JWT **string** — the SDK pastes it verbatim into the WS URL and never calls it if it's a function ("Auth request failed: builder error" until fixed). Keep it in sync on every exchange; refresh periodically since the WS reads it on each (re)connect.
- Streamed events are channel-wide: scope UI state by `message_id` and only accept a stream while awaiting a reply; the persisted assistant message first arrives with empty content, then fills in shortly after `action:"complete"`.

- Agent "thinking process" is NOT streamed as events; it is stored as child items under the reply message item (item_type "activity", names like "001-thinking", markdown in type_data.content). Fetch via listChildren(messagePath).
- Duplicated/interleaved live reply text = the token stream delivered twice (likely gateway reconnect double-subscription); the persisted message is clean, refresh self-heals.

- Channels need type_data.auto_thread:"true" for the kernel to thread agent replies under the user root message; without it replies land top-level (old "kernel bug"). The Revven Agent channel now has it; app checks/sets it on load.

## Streaming reliability (client mitigations)
- Gateway sometimes re-delivers the same token_stream 2-3x (server bug) → interleaved garbled text. Mitigate with a chunk fingerprint dedupe (`action|message_id|name`, ~3s window) in the subscription handler.
- Gateway can crash mid-turn and never send `complete` → streamed bubble hangs until page refresh. Mitigate with a stall watchdog: after ~30s of silence refetch messages and hand over to the persisted copy; after ~90s hard-reset the live view.
- **Why:** both bugs are server-side (reported to FSAOS team); client can only mitigate. These guards were lost once in a refactor — verify they exist before debugging "garbled/stuck" stream reports.

## Search / resolve over chats
- `resolve` returns chat content as `item_type: "message"` (not table names): the ingest unpacks Supabase conversations into the member's revven-agent channel as native FSAOS messages.
- Such items have no `url`; identify ingested ones via `type_data.metadata.source_kind === "conversation"` + `source_id` (= original conversation id → `/v2/chat/:id`). Title from `type_data.message` snippet; thread root = first `msg-*` path segment after the channel.
