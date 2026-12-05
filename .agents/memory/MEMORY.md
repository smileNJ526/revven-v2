# Memory Index

- [V2 UI conventions](v2-ui-conventions.md) — v2 work: shadcn/ui primitives only, v2 theme tokens only, everything under /v2 routes; never touch v1 pages or tokens.
- [v2 design taste](v2-design-taste.md) — user rejected neon/gradient "cyberpunk" restyling; keep v2 visuals clean and restrained, validate on one page first.
- [Supabase constraints](supabase-constraints.md) — anon-key only, user applies migrations; conversations.model is functional not a tag; `.dark` must sit on same element as `.v2-theme`.
- [FSAOS SDK quirks](fsaos-sdk.md) — SDK invalidate helpers hit its internal query client (no-op here); invalidate via app client. AI chat = message item into aiMode-on channel.
- [Stale v2/main via git protocol; direct authed fetch](v2-stale-remote-ref-and-fetch.md) — gitPull fetches a week-old v2/main → spurious MERGE_CONFLICT; REST has the true tip; land objects via temp http.extraheader + ShellExec git fetch (not execSync).
- [Supabase .env convention + checkout trap](v2-dotenv-supabase-config.md) — VITE_SUPABASE_* live in an untracked local .env; checking out the OLD v2/main lineage (which tracks .env) then back DELETES it → "supabaseUrl is required".
- [v2 area is admin+code gated](v2-access-gating.md) — /v2/* strands non-admins on "Access denied"; make-v2-default routing must gate on profile.is_admin (useUserProfile), fall back to /dashboard.
- [v2 Tools index design](v2-tools-index-design.md) — /v2/tools = icon-tile ToolsGrid in V2Layout; keep every tool link inside /v2 (dedicated /v2/<tool> pages); /v2/tools/:id is only a generic DB chat runner.
- [ToolShell "Persona standard"](v2-toolshell-standard.md) — /v2 tools wrap ToolShell not V2Layout; leaving V2Layout silently drops its admin/access gate (re-add <V2Gate> per route) + its V2Toaster; useV2Shell falls back to ToolShell theme.
- [V2 dark mode single source of truth](v2-dark-mode-sync.md) — all authed v2 shells init+persist localStorage `v2_dark`; a shell that ignores the key desyncs; public /v2 landing is intentionally independent.
- [v2 typecheck scoping trap](v2-typecheck-scoping.md) — typecheck:v2 only covers src/v2, src/shared, tests/v2; src/components/v2/** uses lenient tsconfig.app.json (no dead-import check); TS2688 jest-dom error is pre-existing.
- [Mockup-sandbox setup gotchas](mockup-sandbox-setup-gotchas.md) — sandbox needs its OWN `npm install` (artifact root install is partial); preview URLs live under `/__mockup/`; sandbox deps can crash the main app with ENOSPC → set `server.watch.ignored` for `.local` (pnpm store, biggest offender), `.cache` & `artifacts` in main vite config.
- [v2 chat backend runs from main](v2-chat-backend-deploy-split.md) — chat edge fns deploy from main, not ui/* branches; worker's >80-char "substantive" gate mislabels short answers "…did not return an answer" (all models).
- [UserProfile type vs view drift](profile-type-view-drift.md) — UserProfile is a hand-cast over profiles_with_roles select('*'); name field is display_name (no full_name); V2Header renders in TWO shells; type can silently drift.
- [v2 page layout](v2-page-layout.md) — src/pages/V2*.tsx is live; src/pages/v2/ holds only net-new merged tools; src/v2/ is the parallel /v2next app. Lists use limit-in-queryKey + Load more.
- [Git push from workspace](git-push.md) — git commit fails (no author identity); use the gitPush callback with the attached GitHub connection instead.
- [Revven v2 tool redesign](revven-v2-tool-redesign.md) — v2/main is the consolidated base with all 4 tools at /v2/tools/<tool>; put access code/config in Replit secrets not per-branch .env; theme/parity/404 gotchas inside.
