# v2 Architecture — The Binding Contract

> **Read this before writing any code under `src/v2` or `src/shared`.**
> It is the contract for humans and coding agents alike. Do not "improve" the
> structure described here in passing — propose contract changes explicitly,
> in this file, in their own commit.

## 1. Purpose & status

v2 is the **parallel foundation** for Revven's UI/UX redesign, served at
**`/v2next`** — the `V2_BASE` constant in `api/basePath.ts` is the single
source of the mount point. The original `/v2` UI (v1 pages such as
`src/pages/v2/*` and `src/pages/V2*.tsx`) stays live while the redesign is
built here; at the final cutover `V2_BASE` flips to `/v2` — the only other
files that change are tests asserting literal `/v2next` URLs. v2 coexists
with the current production UI ("v1") and shares its backend integrations
(Supabase, auth, workspaces). The scaffold shipped **structure, not design**;
since then the team has ported the real Revven design language into
`styles/tokens.css` (§9) and layered 29 feature slices and their pages on top
of that structure, screen by screen.

## 2. The two worlds & the strangler-fig seam

- **v1** = everything under `src/pages`, `src/components`, `src/layouts`,
  `src/hooks`, `src/contexts`, `src/lib`, `src/integrations`, … Loose
  TypeScript, legacy patterns. **Frozen**: bug fixes only, follow local style.
  Naming hazard: `src/pages/v2/`, `src/pages/V2*.tsx`, and
  `src/components/v2/` (e.g. `V2Gate`) are all **v1-world** code serving the
  original `/v2` product URLs — a `v2` in a v1 path does not make it part of
  this contract.
- **`src/shared`** = thin **facade modules** that re-export the UI-free v1
  kernel (supabase client + types, `useAuth`, `useWorkspace`, `cn`,
  `getFunctionAuthHeaders`, `downloadImage`, brand-voice questions). This is
  v2's ONLY door into v1. When v1 is later moved (e.g. into `src/v1/`) or
  rewritten, only the re-export paths inside these facades change — v2 code is
  never touched. Facades contain **re-exports only**: no logic, no state, no
  new abstractions.
- **`src/v2`** = the new world. Strict TypeScript, TDD, enforced import
  boundaries.

```
            v1 (frozen)                          v2 (this contract)
  pages/ components/ hooks/ ...          pages/ → features/ → api/, components/
        │  ▲                                        │
        │  └── v1 NEVER imports @/v2 or @/shared    │
        ▼                                           ▼
   UI-free kernel  ◄────── re-exports ──────  src/shared facades
   (integrations/supabase, contexts/Auth…,
    lib/utils)
```

(The sole exceptions to the diagram's "NEVER" are the sanctioned `App.tsx`
lazy mounts listed in §6: `V2App`, the five `public/` pages, and `V2_BASE`.)

## 3. Non-negotiable rules

1. **Never import v1 paths** (`@/pages`, `@/components`, `@/layouts`,
   `@/hooks`, `@/contexts`, `@/integrations`, `@/lib`, `@/utils`, `@/config`,
   `@/data`, `@/types`, `@/test`) from v2. ESLint enforces this
   (`no-restricted-imports`). The v1 kernel is reached via `@/shared/*` only.
2. **Never mount a second provider** for things v1 already provides: no
   `BrowserRouter`, no `QueryClientProvider`, no `ThemeProvider`, no
   `TooltipProvider`, no toaster. `/v2/*` renders INSIDE v1's provider tree
   (see §6).
3. **Notifications**: use `notify` from `@/v2/components/notifications/notify`
   (`notify.success|info|warning|danger(title, { description?, duration? })`)
   — it renders the template panel through the globally-mounted sonner
   toaster. Raw sonner `toast()` only for plain text; never
   `@/hooks/use-toast` (UI-tangled v1 module).
4. **Strict types must pass**: `npm run typecheck:v2` is a hard CI gate. No
   `any`, no non-null assertions (`!`) — use `skipToken`, narrowing, or `??`.
5. **Tests first** (see §10). Every behavior lands as a failing test before its
   implementation. Coverage bar for v2 files: 70% lines/functions/statements,
   60% branches.
6. **Design tokens only from `styles/tokens.css`** (§9). Never hard-code colors
   and never use v1-only vars or classes.
7. **Alias-only imports**: `@/v2/...`, `@/shared/...`, or `./sibling` (test
   files may also use `@tests/v2/...`). No parent-relative (`../`) imports —
   lint-enforced.
8. **Named exports only**. Exceptions — files v1's `App.tsx` mounts via
   `React.lazy`, which requires default exports: `V2App.tsx` and the five
   `public/Shared*.tsx` pages.
9. **No new npm dependencies** without explicit human sign-off.
10. **Reserve the `V2_BASE` URL prefix** (`/v2next` today, `/v2` after
    cutover): never add a v1 route starting with it. The `/v2/...` routes that
    exist today are the original v1 product UI — grandfathered until cutover,
    when they are retired or migrated.

## 4. Layer model & dependency rule

Dependencies point **downward only**:

```
routes.tsx ──► pages/ ──► features/<name>/ ──► v2/api/ (ApiError, …)
                 │              │        └───► @/shared/* (facades)
                 │              └───► feature-internal: api.ts → useX.ts → X.tsx
                 ├───► templates/ (layout scaffolds adapted from external templates)
                 └───► components/ (cross-feature controls: guards, toggles)
```

- `routes.tsx` is the only consumer of `pages/`.
- A **page** composes shared state + feature hooks/components and owns
  loading/error/empty presentation.
- A **feature slice** (`features/<name>/`) owns one domain:
  `api.ts` (service) → `use<X>.ts` (query hooks) → components (presentational).
- `v2/api/` holds cross-feature data-layer primitives: `errors.ts`
  (`ApiError`) and `basePath.ts` (`V2_BASE` — the dependency-free mount-point
  leaf that v1's router also imports).
- `v2/components/` holds cross-feature UI (`RequireAuth`, theme,
  notifications, charts; layout scaffolds live in `templates/shell`). Extract
  a component here only on its **second** real use (no premature UI kit).
- `v2/public/` holds the signed-out share pages, lazy-mounted by v1's
  `App.tsx` at public URLs OUTSIDE the `V2_BASE` subtree (`/share/:slug`,
  `/shared-book/:slug`, `/shared-photo/:slug`, `/shared-video/:slug`,
  `/vsl/:slug`). They compose `features/share/` and are the only v2 pages not
  registered in `routes.tsx` (they live outside `V2App`'s route table by
  design — no auth, no shell chrome).

## 5. Directory map

```
src/shared/            # facades: re-exports of the UI-free v1 kernel (ONLY door to v1)
src/v2/
  ARCHITECTURE.md      # this contract
  V2App.tsx            # root: token scope + route table (only default export)
  routes.tsx           # typed route registry — add routes HERE and only here
  styles/tokens.css    # design tokens, scoped to .v2-root (placeholder values)
  templates/           # adaptations of EXTERNAL templates, one subfolder per
                       # source template (see its README):
    shell/             #   V2Layout, Sidebar, Navbar ("sidebar with header" template)
    notification/      #   Notification (status toast panel — show via components/notify)
    dashboard/         #   StatsRow (used by the home overview) + DashboardTemplate ("Cashflow")
  components/          # cross-feature generic controls (authored, not
                       # template-derived), grouped by domain:
    auth/              #   RequireAuth (auth gate)
    theme/             #   ThemeSelector (light/dark/system — lives on the Settings page)
    notifications/     #   notify (notification API over the global sonner toaster)
    charts/            #   ChartCard, ChartTooltip, WorkDistributionDonut,
                       #   ActivityBarChart (recharts + --chart-* tokens; see §9)
  pages/               # route composition roots (HomePage, SettingsPage,
                       # PlaceholderPage, NotFoundPage, one page per tool)
  public/              # signed-out share pages (SharedPrompt, SharedEbook,
                       # SharedPhoto, SharedVideo, SharedVSL) — lazy-mounted
                       # from v1's App.tsx at public URLs (/share/:slug, …);
                       # default exports (React.lazy); NOT in routes.tsx
  api/                 # cross-feature data primitives (errors.ts, basePath.ts)
  features/<name>/     # one folder per domain slice (profile is the exemplar;
                       # 29 slices as of 2026-07)
tests/v2/              # ALL v2 tests — at the repo root, OUTSIDE src, in one
                       # tree MIRRORING src/v2 (tests/v2/pages/HomePage.test.tsx
                       # tests src/v2/pages/HomePage.tsx); plus tests/v2/utils.tsx
                       # (render helpers + fixtures, imported as @tests/v2/utils).
                       # src/v2 contains source only — never test files.
```

Folder rules: no loose files at a group root — every component lives in a
domain subfolder (`components/charts/…`; future modals go in
`components/modals/`), every template adaptation in its source-template
subfolder, every feature in its slice folder. Atomic-design-style grouping:
generic controls (components) → template scaffolds (templates) → pages.

## 6. Runtime context

`src/App.tsx` mounts v2 lazily at `` `${V2_BASE}/*` `` (see `api/basePath.ts`):
the route element is `ProtectedRoute` → `V2Gate` → `Suspense` →
`React.lazy(() => import("./v2/V2App"))`. `V2Gate`
(`src/components/v2/V2Gate.tsx`, a **v1** component) double-gates the area
during the parallel-run phase: admin role + `VITE_V2_ACCESS_CODE`. `App.tsx`
additionally lazy-mounts the five `public/Shared*` pages at their public
share URLs (§5). These — `V2App`, the five `public/` pages, and the
`V2_BASE` constant — are the ONLY sanctioned v1 → v2 imports; everything
else in v1 must stay out of `@/v2` and `@/shared`. Everything below the
mount is already provided by v1:

- **QueryClient** (module-scope in App.tsx; retry 1, no refetch-on-focus).
  v2 query keys are namespaced (§8) so v1 invalidations never collide.
- **next-themes** (`attribute="class"`, default light): `.dark` lands on
  `<html>` when dark is chosen, and `tokens.css` defines `.dark .v2-root`
  overrides.
- **AuthProvider / WorkspaceProvider** — consumed via `@/shared/auth` and
  `@/shared/workspace`.
- **Toasters** (shadcn + sonner) are mounted globally; call sonner's `toast()`.

## 7. Routing recipe

1. Create the page component (in `pages/` or a feature slice).
2. Append ONE entry to `v2Routes` in `routes.tsx`:
   `{ path: "settings", label: "Settings", icon: Cog6ToothIcon, element: <SettingsPage />, requiresAuth: true, hideFromNav: true }`.
   `hideFromNav` is optional — set it when the page shouldn't appear in the
   sidebar (the real settings entry uses it; Settings is reached from the
   navbar profile menu instead).
3. Done — `V2App` renders it, the `Sidebar` adds it to the nav (icon included)
   unless `hideFromNav: true`, and `v2Path("settings")` builds links to it.

Shell chrome is built on **Headless UI + Heroicons** (24/outline, plus
20/solid where the source template uses it) — adapted from the Tailwind Plus
"sidebar with header" template, restyled purely via the semantic tokens. The
navbar's search input and notifications bell are unwired placeholder slots;
in the profile menu, Account settings (→ `v2Path("settings")`) and sign-out
are wired while Support/License are placeholders. Theme selection lives on
the Settings page
(`ThemeSelector`), not in the navbar.

`requiresAuth: true` wraps the element in `RequireAuth` (spinner while the
session loads, redirect to `/` when signed out). The `*` catch-all inside v2
renders `NotFoundPage`. Linking to v1 URLs (`<Link to="/dashboard">`) is fine —
that's navigation, not a code dependency.

## 8. Data-layer pattern (service → hook → component)

The living example is **`features/profile/`** — copy it.

- **Service** (`features/<f>/api.ts`): the ONLY place a feature imports
  `@/shared/supabase`. Plain async functions: typed args in, typed data out
  (`Pick<Tables<"table">, ...>` subsets), `throw toApiError(error)` on failure.
  No React, no toasts, no cache knowledge.
- **Hooks** (`features/<f>/use<X>.ts`): React Query only. Every feature exports
  a `<feature>Keys` registry; keys follow `["v2", <feature>, ...params]` — the
  `"v2"` prefix keeps v2 cache entries isolated from v1's unnamespaced keys
  (v1's AuthContext invalidates `["profile"]` on sign-in, for example).
  Conditional queries use `skipToken`, never `enabled` + `id!`.
- **Components**: presentational, props-only. Pages own the
  pending/error/empty/data branching.
- **Errors**: services throw `ApiError` (see `v2/api/errors.ts`); UI narrows
  with `instanceof ApiError`.
- **Edge functions**: services call them via the existing
  `src/shared/function-auth.ts` facade (`getFunctionAuthHeaders`) — already
  consumed by several slices. Same pattern for any other kernel module
  (`late-api`, …; `image-utils` is already facaded): facade first, then use.
  **Never facade** `CelebrationContext` or `hooks/use-toast` — they import
  v1 UI.

## 9. Design tokens & styling

`styles/tokens.css` defines the SAME semantic variable names v1 uses
(`--background`, `--primary`, `--radius`, …) but **scoped to `.v2-root`**
(plus `.dark .v2-root`). Consequences:

- All standard Tailwind utilities (`bg-background`, `text-foreground`,
  `border-border`, `bg-primary`, …) just work inside v2 with v2 values.
- v1 is untouchable by construction: every selector is `.v2-root`-prefixed and
  no v1 DOM lives inside `.v2-root`.
- **Banned in v2**: v1-only vars (`--gradient-*`, `--glow-*`, `--electric-glow-*`,
  `--sidebar-*`) and v1 component classes (`.glass-card`, `.gradient-text`,
  `.btn-glow`, `.input-glow`) — they'd silently inherit v1 values.
- The values in `tokens.css` are the **real Revven design language**, ported
  from v1's `src/styles/v2-theme.css`. Palette changes happen in `tokens.css`
  and nowhere else.
- **Chart colors**: series use `--chart-1..4` (defined per theme in
  `tokens.css`, validated with the dataviz six-checks validator against each
  surface). Assign slots in fixed order — never cycle, re-sort, or repaint
  survivors when data changes. The light palette carries a contrast WARN on
  slots 3/4: every chart must show visible value labels (legend with numbers,
  sr-only table twin, or adjacent stat tiles). Charts are recharts-based via
  `components/charts/` (ChartCard chrome + ChartTooltip hover layer — the
  hover layer is mandatory on every plot).
- **Motion conventions**: 150ms `transition-colors` for hover/focus states,
  200ms content entrances (`v2-fade-in`, applied by V2Layout per route),
  300ms drawer/overlay transforms (Headless UI `data-[closed]:` transitions).
  Every animated element carries a `motion-reduce:` variant, and the
  `tokens.css` motion block is wrapped in `prefers-reduced-motion:
  no-preference` — reduced-motion users get instant state changes. Keyframes
  live in `tokens.css` only.
- Known caveat: Radix/vaul portals render into `<body>`, OUTSIDE `.v2-root`.
  The established fix is the paint-free `.v2-scope` class (defined next to
  `.v2-root` in `tokens.css`): add it to the portal content to restore the
  token scope — the `Notification` panel and `ChartTooltip` already use it
  inside sonner's portal. Sonner's own toast chrome intentionally keeps
  global styling (shared chrome).

## 10. Testing policy & TDD workflow

- **All v2 tests live under `tests/v2/`** — at the repo root, outside `src` —
  in one tree mirroring `src/v2` (`tests/v2/features/profile/api.test.ts`
  tests `src/v2/features/profile/api.ts`). Never place `*.test.*` files
  anywhere under `src`. Tests import their subject via `@/v2/...` aliases and
  shared helpers via `@tests/v2/utils`; mocking an alias intercepts the
  subject's own relative imports too (same resolved module).
- **Red → green → refactor**, always:
  1. `npm run test:v2` (watch mode) — write the failing test.
  2. Implement the minimum to pass.
  3. Refactor; then `npm run typecheck:v2` and
     `npx eslint src/v2 src/shared tests` must be clean before commit.
- **Mock exactly one layer down**:
  - presentational component tests mock nothing;
  - hook tests mock the sibling service (`vi.mock("./api")`);
  - page tests mock the auth facade + the service (hook + React Query run real);
  - service tests mock `@/shared/supabase` with a minimal typed stub of the
    exact query chain;
  - shell tests mock the auth facade + page components.
- Use `tests/v2/utils.tsx` via `@tests/v2/utils` (`renderWithProviders`,
  `createTestQueryClient`, `makeUser`, `makeAuthState`, `makeProfile`).
  **Never** import `@/test/**` (v1's mocks are loosely typed and cross the
  boundary).
- Coverage: v2 files are held to 70/70/60/70 (vitest per-glob thresholds);
  `npm run test:coverage` enforces it.

## 11. How to add a feature (step-by-step)

Copy `features/profile/` as the reference at every step.

1. `mkdir src/v2/features/<name>` and `tests/v2/features/<name>`.
2. **RED**: write `tests/v2/features/<name>/api.test.ts` — mock
   `@/shared/supabase`, specify the service contract (columns, filters,
   null/error behavior). Watch it fail.
3. **GREEN**: implement `features/<name>/api.ts` (typed service, `ApiError`
   on failure).
4. **RED**: write `tests/v2/features/<name>/use<X>.test.tsx` (mock
   `@/v2/features/<name>/api`); **GREEN**: implement the hook +
   `<name>Keys` registry.
5. **RED**: write component tests (same mirrored test path); **GREEN**:
   implement presentational component(s).
6. **RED**: write/extend the page test in `tests/v2/pages/` (mock auth facade
   + service); **GREEN**: compose the page; register the route in `routes.tsx`
   (§7).
7. `npm run typecheck:v2` + `npx eslint src/v2 src/shared tests` +
   `npm run test:run` all clean → commit.

## 12. Naming & code conventions

- Files: `PascalCase.tsx` for components/pages, `camelCase.ts` for modules,
  `use<X>.ts` for hooks, `api.ts` for services.
- Every file starts with the TSDoc header (template below). Every exported
  symbol carries TSDoc.
- Explicit props interfaces; no `React.FC`; function declarations for
  components; explicit `ReactElement` return types.
- React-19-ready: no `forwardRef`/`defaultProps`/PropTypes/legacy context. If a
  ref is unavoidable before the React upgrade, use `forwardRef` with a
  `TODO(react19)` comment.
- No enums, no namespaces, no constructor parameter properties
  (`erasableSyntaxOnly` enforces this) — use `as const` objects and unions.
- `import type { ... }` for type-only imports.
- Unused-but-required params: prefix with `_`.

File-header template:

```ts
/**
 * @file <one-line purpose>.
 * @layer <app-shell | feature:<name> | api | components | pages | test | shared>
 *
 * Allowed imports: @/v2/* (same layer or below), @/shared/*, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
```

## 13. What NOT to do

- No barrel `index.ts` files (import from the concrete module).
- No state-management library; server state lives in React Query, local state
  in components. Escalate to a human if you believe otherwise.
- No dependency-injection containers, factories-of-factories, or speculative
  abstraction (YAGNI — extract on the second concrete use, not before).
- No premature shared UI kit: a component moves from a feature to
  `v2/components/` only when a second feature needs it.
- No `any`, no `as any`, no non-null assertions.
- No `supabase` access outside `features/*/api.ts`.
- No edits to `src/index.css`, `tailwind.config.ts`, or any v1 file as part of
  v2 feature work (the sanctioned exception: behavior-preserving type fixes to
  kernel files when `typecheck:v2` demands them — keep them minimal and
  separate).
- No ad-hoc `<Route>` elements outside `routes.tsx`.

## 14. Definition of done

- [ ] Tests were written first and all pass (`npm run test:run`).
- [ ] `npm run typecheck:v2` clean.
- [ ] `npx eslint src/v2 src/shared tests` clean (boundaries included).
- [ ] Coverage bar held (`npm run test:coverage`).
- [ ] TSDoc file header + exported-symbol docs present.
- [ ] Route added via `routes.tsx` only; tokens via `tokens.css` only.
- [ ] Verified in the browser at `${V2_BASE}` (`/v2next` today), and v1
      spot-checked unaffected.
