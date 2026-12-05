---
name: v2 page layout after all-tools merge
description: Which v2 page trees are live vs legacy/parallel; where new tool pages go
---
Three v2-ish trees coexist:
- `src/pages/V2*.tsx` — the LIVE v2 pages (routed in App.tsx). Same-purpose duplicates that once lived under `src/pages/v2/` were deleted in the July 2026 cleanup.
- `src/pages/v2/` — only the net-new tools from the all-tools merge (persona/email/newsletter/VSL/transcription/web-scraper/funnel-blueprint/news-jacking/hooks-on-tap/perfect-hire/logo/vector/brand-kit), routed at `/v2/tools/<slug>` wrapped in `V2Gate`.
- `src/v2/` — a parallel next-gen app served at `${V2_BASE}` (`/v2next`), planned to replace the shims at cutover.

**Why:** the merge brought a second copy of ~13 tool pages; keeping one live copy avoids drift.
**How to apply:** before adding/editing a v2 tool page, check App.tsx routing to find the live file; don't resurrect `src/pages/v2/` duplicates. List pages use the "limit state in queryKey + .limit() + Load more" pagination pattern — follow it for new lists.
