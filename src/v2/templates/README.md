# templates/

Everything adapted from **external templates** lives here, **one subfolder per
source template** (tests live in `tests/v2/templates/<subfolder>/`):

- `shell/` — `V2Layout`, `Sidebar`, `Navbar`: the application shell, from the
  Tailwind Plus "sidebar with header" template (Headless UI + Heroicons).
- `notification/` — `Notification`: status toast panel
  (success/info/warning/danger), from the Tailwind Plus "simple notification"
  template; shown via `@/v2/components/notifications/notify` (which rides the
  globally-mounted sonner toaster).
- `dashboard/` — from the Tailwind Plus "Cashflow" page: `StatsRow` (stat-tile
  grid; the home overview renders real counts through it) and
  `DashboardTemplate` (the full stats/activity/clients scaffold; props-driven,
  currently unused stock for future screens).

When adapting a NEW template, create a new subfolder for it.

Rules (on top of src/v2/ARCHITECTURE.md):

- Every adaptation must be translated to **v2 semantic tokens** (no hardcoded
  palette classes) and **Tailwind 3.4 syntax** (`leading-6` not `text-sm/6`,
  `data-[closed]:` not `data-closed:`), be strict-TS clean, and use router
  links + the route registry instead of static `<a href>` lists.
- Motion follows the conventions in ARCHITECTURE.md §9 (150/200/300ms,
  `motion-reduce:` variants on every transition).
- Code we author ourselves (e.g. `ThemeSelector`, `RequireAuth`, the `notify`
  API) stays in `../components/` — this folder is only for adaptations of
  external templates.
- When adapting a new template, put the adapted result here with a file
  header naming the source template.
