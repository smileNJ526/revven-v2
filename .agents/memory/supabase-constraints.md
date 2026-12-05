---
name: Supabase constraints
description: How this app's Supabase backend limits agent work (RLS, migrations, theming key gotcha)
---

- Frontend-only app on the user's own Supabase; agent has anon key only. Schema/policy changes go in `supabase/migrations/*.sql` files, but the **user must apply them** (SQL editor / CLI) — nothing here auto-applies them.
- `usage_logs` had no authenticated INSERT policy after the 2026-02-09 service-role policy cleanup; client-side inserts fail silently until the 2026-07-27 migration adding "Users can insert own usage logs" is applied.
- `conversations.model` is functional (the chat worker reads it, and every send overwrites it) — it cannot be reused as a surface tag. Revs chats are tagged via `usage_logs` rows (feature_type `revs_chat`, metadata.conversation_id) instead.
- Challenge progress/XP has NO server-side automation; use the `increment_challenge_progress` RPC (added 2026-07-27 migration) for atomic progress + one-time XP award. Client-side upsert+award_xp is race-prone.
- v2 theming: dark variables only apply when `.dark` is on the **same element** as `.v2-theme` (`.v2-theme.dark` selector). A nested `.v2-theme` without `.dark` resets to light. Shared persisted key: localStorage `v2_dark` = "true"/"false" (also used by ToolShell/V2Shell); a `v2-theme-change` window event announces toggles.
