# Revven — agent guide

AI content-creation SaaS. Vite + React 18 + TypeScript + Tailwind/shadcn +
Supabase (auth/DB/storage/edge functions) + TanStack Query. Chat streaming goes
through a separate Railway backend (`VITE_CHAT_API_URL`).

## Commands

- `npm run dev` — dev server at http://localhost:5000
- `npm run test` — vitest watch · `npm run test:run` — CI mode
- `npm run test:v2` — watch only `src/v2` (the TDD loop)
- `npm run typecheck:v2` — strict typecheck for `src/v2` + `src/shared` (hard CI gate)
- `npm run lint` · `npm run build`

## The one rule that matters

Two UI generations coexist:

- **`src/v2/**`** — the NEW architecture (strict TS, TDD, import boundaries).
  ALL new feature work goes here. **Read `src/v2/ARCHITECTURE.md` first — it is
  the binding contract.** Base your changes on its layer model and recipes; do
  not restructure it.
- **`src/pages`, `src/components`, `src/hooks`, …** — v1 legacy, served in
  production. Bug fixes only; follow the local patterns; do not refactor
  architecture in place.
- **`src/shared/**`** — facades re-exporting the UI-free v1 kernel to v2.
  Re-exports only, never logic.

v2 must never import v1 paths (ESLint-enforced; go through `@/shared/*`), and
v1 must never import `@/v2` or `@/shared`.

## Gotchas

- There is no global typecheck; only `typecheck:v2` gates CI. v1 compiles loose
  (`strict: false`) — don't "fix" v1 types in passing.
- v2 runs INSIDE v1's provider tree (QueryClient, next-themes, Auth, Workspace
  are already mounted). Never add a second router/provider/toaster in v2.
- Tests: v1 tests live in `src/test/**`; v2 tests live in `tests/v2/**` at the
  repo root (one tree mirroring `src/v2` — never put `*.test.*` under `src`),
  with shared helpers at `@tests/v2/utils`. Both share `src/test/setup.ts`
  (env shims).
- npm is canonical (CI runs `npm ci`); ignore `bun.lock`.
- Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`,
  `VITE_SUPABASE_PROJECT_ID`, `VITE_CHAT_API_URL`.
- The `/v2` URL prefix is reserved for the v2 subtree — never add a v1 route
  under it.
