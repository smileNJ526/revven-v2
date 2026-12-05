# Option B — add-to-library: implementation plan

Scope of this document: the dedupe survey (executed now), then the ordered build that follows it. Nothing destructive runs without an explicit go.

## Two corrections found while checking the tables

1. **There is no `source_url` column.** `user_images` stores `image_url`; `user_videos` stores `video_url`. Every reference to `source_url` in the agreed spec maps to those two columns. The index and the survey use the real column names.
2. **Inbound references are narrower than assumed.** `user_images` is referenced by exactly two tables — `image_tags` and `pack_items` (both `ON DELETE CASCADE`). `user_videos` has **no** inbound foreign keys at all. So video pre-clean protection reduces to `share_slug` and `is_public` only, and the "community post references an image" concern does not exist as an FK.

Both tables also lack an `fsaos_ref` column today — it is added by the index migration.

## Step 1 — Dedupe survey (read-only, runs first)

One report covering both tables, all time, five buckets:

- **A. Exact collisions** — duplicate `(user_id, image_url)` / `(user_id, video_url)`: pair count, row count, users affected.
- **B. Near-collisions** — same user + same `prompt_used` + same `model_used`, different URL.
- **C. URL instability** — collisions counted twice: raw URL, and URL with query string stripped. The gap between the two numbers is the population a raw unique index would miss, and it decides whether the secondary index is worth shipping.
- **D. NULL / empty URL counts** per table — sizes the partial-index exclusion.
- **E. Protected-reference conflicts** — within each duplicate group: how many groups contain two or more protected rows (`share_slug` set, `is_public = true`, or referenced by `image_tags` / `pack_items`), and separately how many groups where the protected row is **not** the oldest. The second bucket is the one that forces exclusions, and it is likely larger than the first.

Output: counts per bucket, plus a recommendation on the secondary index. The key decision comes back from your side before anything ships.

## Step 2 — Index migration (after the survey report is accepted)

- Add `fsaos_ref text` to both tables.
- Primary key: `unique (user_id, fsaos_ref)` as a **partial** unique index, `where fsaos_ref is not null` — client rows carry no ref and are untouched.
- Secondary URL index: shipped or dropped per your decision from step 1. If shipped, partial (`where image_url is not null and image_url <> ''`) and excluding the conflict pairs from bucket E.
- Matching `SELECT` policy on both tables so the function can read back the inserted row.
- Verify `EXECUTE` on `fsaos_build_url` for `authenticated`; grant if missing.

Pre-clean, if the survey shows it is needed, is a **separate** migration after this one, gated on explicit approval, and exports losers to `fsaos_dedupe_backup_YYYYMMDD` before any delete.

## Step 3 — `add-to-library` edge function

- Single function, both media types. Input: media kind, URL, prompt, model, title, `fsaos_ref`.
- JWT-verified caller; tier gate applied with parity to the human path.
- No download-to-storage for video: insert whatever URL the generation returned, exactly as the client does today.
- Idempotent on `(user_id, fsaos_ref)` — upsert semantics, so a retry lands exactly once and returns the same row.
- 403 body names the required tier and states that re-saving after an upgrade will succeed. No insert, no ref written, no retroactive mirroring.

## Step 4 — Allowlist (last)

Add `add-to-library` to `ALLOWLIST` in `fsaos-gateway/index.ts`. This is two deploys — the gateway function redeploys alongside the new one.

## Explicitly out of scope

The 8 client insert sites, the 18 generation functions, music (already correct), and any backfill.

## Deliverables

Survey report first. Then the index migration, the function, one worked image save and one worked video save (request → response → row), and the 403 case demonstrated on a base-tier image save.
