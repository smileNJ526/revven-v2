---
name: Revven v2 tool redesign
description: Branch layout, conventions, access-code gate, and verification loop for Revven 2.0 tool pages at /v2/tools/<tool>.
---

# Revven v2 tool redesign

Each v1 tool is re-skinned into a standalone v2 page at `/v2/tools/<tool>-generator`. v1 pages/components stay byte-for-byte untouched — always create NEW files, never edit v1.

## Branch layout (updated 2026-07-17)
`v2/main` is the consolidated base, committed LOCALLY only (the earlier push to origin was rolled back at the user's request — origin/v2/main is back at the pre-tools merge): v2 shell + all 4 tools (Persona, Email, Newsletter, VSL) at `/v2/tools/<tool>-generator`, plus a `/v2/tools` launcher (`src/pages/v2/Tools.tsx` + reusable `src/components/v2/ToolsGrid.tsx`, data-driven via the `v2Tools` array), with the sidebar "Tools" item wired to `/v2/tools`. The tools grid lives ONLY on `/v2/tools` — the `/v2` home is a plain welcome, NOT a tools list.
**VSL was the last to land** — ported from `ui/vsl-generator#<id>` into `v2/main` on 2026-07-17 (page `src/pages/v2/VSLGenerator.tsx` + `src/components/v2/vsl-generator/*`, added to the `v2Tools` array + a `/v2/tools/vsl-generator` route). Reusable pattern for porting an old-branch tool: `git checkout <branch> -- <page + component dir>`, add one `v2Tools` entry, add one aliased `<ProtectedRoute><V2Gate>` route in `App.tsx`, then add the Back button (old-branch pages predate that convention).
**Adding a NEW tool now: base it on `v2/main`** — it has all tool pages, so siblings no longer 404. The old `ui/<tool>#<id>` branches remain only as historical source.
**Parallel builds of the same tool:** an old `ui/<tool>#<id>` branch and `v2/main` sometimes built the SAME tool independently, so `v2/main` and the branch have rival copies of `src/pages/v2/<Tool>.tsx` + `src/components/v2/<tool>/*`. `v2/main`'s copy is authoritative. Merging such a branch back is for history-preservation + additive extras only (new deps, image assets): resolve every overlapping source file to `v2/main` (`git checkout HEAD -- <file>` mid-merge, then commit), and do NOT keep git's auto-merged blend of the two parallel implementations — the branch's page can expect different component prop/export APIs than `v2/main`'s, so a blend risks a silent mismatch. Also drop any `.env` line the branch committed (e.g. `VITE_V2_ACCESS_CODE`) — that belongs in a Replit secret.

## Pushing one tool from the stacked v2/main
Tools are committed stacked on `v2/main` (each new tool on top of the last), and each has its own `ui/<tool>#<id>` target branch. To push ONE tool, create the local branch AT THAT TOOL'S OWN COMMIT, not at `v2/main` HEAD: `git checkout -b "ui/<tool>#<id>" <tool-commit>`, `gitPush({})`, then `git checkout v2/main`. Pushing `v2/main` HEAD leaks every tool stacked ABOVE it into that branch; commits BELOW it (earlier tools + prior history) unavoidably ride along (e.g. the Web Scraper branch also carries the Transcription commit). Isolating a tool from earlier ones needs a cherry-pick onto a clean base.
**Why:** pushing Web Scraper to its branch — using its own commit (not v2/main HEAD, which had Funnel Blueprint on top) kept the later Funnel Blueprint commit out of the Web Scraper branch. Confirm the push via the `gitPush` callback's `success:true` (plain `git ls-remote` can't auth).
**Verify scoping with the exact v2 path** (`test -f src/pages/v2/<Tool>.tsx`), NOT a loose name grep: each tool also has a pre-existing v1 page (`src/pages/WebScraper.tsx`, `src/pages/FunnelBlueprintCreator.tsx`) that a case-insensitive grep matches, giving false "present" positives at commits where the v2 tool doesn't actually exist yet.

## Things do NOT travel between branches
Untracked files and `.env` are per-branch; a branch switch can even wipe untracked dirs (`.agents/memory` was wiped switching to `v2/main`). Anything that must survive branch switches belongs in a Replit secret / shared env var, not `.env` or an untracked file.

## Access-code gate (VITE_V2_ACCESS_CODE)
`src/pages/V2.tsx` (behind ProtectedRoute) reads `import.meta.env.VITE_V2_ACCESS_CODE`; if unset it shows "No access code is configured (VITE_V2_ACCESS_CODE). Access is disabled."
**Store it as a Replit secret, NOT in `.env`.**
**Why:** `.env` is committed to git (tracked, not gitignored) so it is per-branch — a code added on one branch is absent on the next, so every fresh branch boots with no code and the gate self-disables (this is the recurring "access disabled" complaint). A Replit secret is per-repl / branch-independent, and Vite still exposes it because it is `VITE_`-prefixed (Vite merges prefixed `process.env` into `import.meta.env` at startup).
**How to apply:** `requestSecrets(["VITE_V2_ACCESS_CODE"])`, then RESTART the workflow (Vite reads env only at startup) and hard-refresh. It is a soft gate (compiled into the client bundle); a deploy/publish build needs the secret present too.

## Gold-standard pattern
Mirror `src/pages/v2/EmailGenerator.tsx` + `src/components/v2/email-generator/*`. v2 page: `src/pages/v2/<Tool>.tsx`; components: `src/components/v2/<tool>-generator/*`. Wire the route in `src/App.tsx` as `<ProtectedRoute><V2Gate><Page/></V2Gate></ProtectedRoute>` — MAIN agent's job; the design subagent cannot touch routes.

## Shared app shell (V2Shell) vs standalone tool pages
`src/components/v2/V2Shell.tsx` (SidebarProvider + `V2Sidebar` + `V2Header`, both sticky; owns dark-mode + text-scale, persisted to localStorage so they survive route changes) wraps ONLY the launcher routes `/v2` (home) and `/v2/tools`. Sidebar active state is route-aware (`useLocation`): Home active on exact `/v2`, Tools on the `/v2/tools` prefix.
**The individual tool pages `/v2/tools/<tool>` (Persona/Email/Newsletter/VSL/Transcription) do NOT use V2Shell.** Each renders a standalone sticky header (Back-to-Tools link -> `/v2/tools`, divider, `bg-primary/10` icon square, title + subtitle) over its own `<main>` (max-w-7xl 12-col grid). Mirror an existing tool page, not V2Shell, when porting a new tool.
**Dark mode on the standalone tool pages:** read/write localStorage `v2_dark` (SAME key V2Shell uses, so it stays in sync), toggle the `dark` class on the page-root div, and give every portal (SelectContent/DialogContent/etc.) `cn("v2-theme", isDark && "dark")` or it renders un-themed. As of the Transcription port only Transcription wires this toggle; the other 4 tool pages predate it -- add the same toggle to each if asked to unify.

## Hard conventions (fail code review otherwise)
- Root wrapper `<div className="v2-theme ...">`, `import "@/styles/v2-theme.css"`, FontInjector (Outfit + Geist Mono).
- Portal content renders OUTSIDE the root wrapper, so DialogContent/SelectContent/AlertDialogContent/PopoverContent/DropdownMenuContent must EACH carry the `v2-theme` class.
- shadcn/ui only; no raw `<button>` (use `Button`); Lucide icons only (verify each name exists).
- No emojis/unicode anywhere, incl. toast titles/descriptions (v1 toasts often have checkmark/warning glyphs — strip them). Gotcha: `•` (U+2022) is below the emoji/arrow codepoint ranges, so an emoji-only regex misses it — grep a broad punctuation range.
- Theme tokens only (bg-background, text-foreground, text-primary, text-destructive…); no hardcoded hex / tailwind palette colors (e.g. emerald).
- Every v2 tool page must render a visible Back button (navigate to `/v2/tools` or browser back). The `/v2/tools` launcher itself relies on the sidebar for navigation, not a Back button.
- Every v2 page/tool must be mobile responsive — verify at mobile widths (the shell sidebar already collapses to a mobile sheet; the tool content must reflow too).

## v1 parity (the risky part)
Preserve 100% of v1 behavior: Supabase table + exact column mapping, edge-function payload shapes, localStorage migration keys, deep links, all form fields/modes. A design subagent optimizes for looks and tends to (1) drop visible action buttons like Regenerate even though the handler prop is passed, and (2) loosen input validation. Re-verify parity against the v1 file; don't trust the subagent's self-report.

## Status-gated dependent queries (react-query wiring)
When a tool splits its "selected entity" into its own react-query (e.g. a single `["<tool>-project", id]` query) AND a dependent query is gated on that entity's status (`enabled: ... && selected?.status === "completed"`), a mutation that changes the status server-side (e.g. the generate edge fn) MUST invalidate the single-entity query key too — not just the list + the dependent key. Otherwise the single-entity query stays stale at the old status, the dependent query never enables, and the view is stuck on its loading spinner forever.
**Why:** Funnel Blueprint's create->generate->display flow hung because only `["funnel-blueprint-projects"]` + `["funnel-blueprint-sections"]` were invalidated on success, leaving `["funnel-blueprint-project", id]` at `status: "draft"` so the sections query stayed disabled. Caught by architect review, not tsc.

## SPA 404 caveat
Vite serves the HTML shell for every path, so `curl` to any `/v2/tools/*` returns 200 even when the route doesn't exist. Verify routes by grepping `src/App.tsx`, never by curl status.

## Verification loop
tsc (filter out test files) -> design subagent -> architect review with `includeGitDiff` comparing v2 vs v1 -> fix findings. Do NOT push to origin without explicit user confirmation (user pushed back on an unrequested push, 2026-07-17) — commit locally and ask first.
