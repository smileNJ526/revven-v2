---
name: verify
description: How to launch and drive this app to verify changes at the browser surface (dev server, preview build, headless Chrome recipe, /v2 flows).
---

# Verifying revven-prompter changes

## Launch

- Dev: `npm run dev` → http://localhost:5000 (binds 0.0.0.0). If `npm ci` fails
  with a lockfile-sync error, use `npm install`.
- Production-like: `npm run build && npx vite preview --host 0.0.0.0 --port 4173`.
  Preview is the right surface for chunk/lazy-loading claims.

## Driving the browser

- The Docker MCP Playwright browser cannot reach `localhost` — use
  `http://host.docker.internal:<port>`. It also drops the connection sometimes
  (EOF); when it does, fall back to:
- **playwright-core + system Chrome** (no browser download): install
  `playwright-core` in the scratchpad (never in this repo) and launch with
  `executablePath: "/usr/bin/google-chrome-stable", headless: true` against
  `http://localhost:<port>`.

## Auth constraint

Signup is invite-gated against the production Supabase — do NOT create
accounts. Signed-in flows need real credentials from the user; without them,
verify the signed-out halves (guards, redirects) and say so.

## Flows worth driving

- `/` fresh load: v1 landing renders; network must contain **no** `V2App-*`
  assets (v2 is a lazy chunk).
- `/v2/bogus`: v2 404 in the `.v2-root` scoped theme; `V2App-*.js/.css` load
  on demand. Computed check: `.v2-root` bg = `rgb(9, 9, 11)` dark /
  `rgb(255, 255, 255)` light (placeholder tokens as of 2026-07).
- `/v2` signed out: RequireAuth redirects to `/`.
- CSS-leak check: after visiting `/v2`, navigate back to `/` and compare
  `getComputedStyle(document.body).backgroundColor` with a fresh load —
  must be identical.
- Theme: next-themes persists to `localStorage.theme` (`light`/`dark`);
  `addInitScript` before load to force a theme.

## Gotchas

- `page.locator("main, body")` grabs body first (script text) — query
  `#root` innerText for what actually rendered.
- The v1 landing has entrance animations; screenshots right after navigation
  catch it mid-fade. Wait or assert computed styles instead.
- Pre-existing at HEAD 59d50f96: 8 failing tests in
  `src/test/components/ContentCalendar.test.tsx` (copy drift) — unrelated to
  most changes; don't chase them as regressions.
