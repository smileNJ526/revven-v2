# Supabase rebuild

Four SQL files that build the complete Revven database in a new, empty
Supabase project. They were produced by replaying all 344 files in
`supabase/migrations`, then dumping the result. The dump matches the live
generated types (`src/integrations/supabase/types.ts`) table for table and
column for column.

Totals: 120 tables, 1,296 columns, 2 views, 95 functions, 107 triggers,
358 RLS policies, 136 foreign keys, 21 storage buckets, 84 storage policies,
9 realtime tables, 4 cron jobs and 3 auth triggers.

## Build order

Run each file in the Supabase SQL editor, or with `psql "$DB_URL" -f <file>`.

1. **`01_platform_setup.sql`** enables the extensions (uuid-ossp, pgcrypto,
   vector, pg_cron, pg_net, pgmq), creates the `fsaos_ingest` queue and stores
   the `fsaos_app_secret` vault secret. Replace `<FSAOS_APP_SECRET>` first.
2. **`02_schema.sql`** creates the `public` schema: the `app_role` enum,
   tables, views, functions, triggers, indexes, RLS policies and function
   grants.
3. **`03_auth_storage_realtime_cron.sql`** creates the auth triggers
   (`on_auth_user_created`, audit, FSAOS signal), the storage buckets and
   their policies, the realtime publication and the cron jobs.
4. **Sign up your first user in the app, then make them admin:**
   ```sql
   INSERT INTO public.user_roles (user_id, role)
   SELECT id, 'admin' FROM auth.users WHERE email = 'you@yourdomain.com';
   ```
5. **`04_seed_reference_data.sql`** loads the reference rows the app expects:
   badges, forum categories, subscription plans, tools, morph styles, FSAOS
   config and the URL map. Afterwards, update
   `fsaos_ingest_config.gateway_url` with the webhook URL that FSAOS issues for
   the new project.

After that:

- Set the edge-function secrets (see the Missing Parts PDF).
- Deploy the functions with `supabase functions deploy`.
- Configure Auth (site URL, redirect URLs, SMTP).
- If you're moving existing users, copy their data with
  `supabase db dump --data-only` from the old project.

## Gaps in the migration history

A clean `supabase db reset` from `supabase/migrations` fails. These files fix
it in the following ways:

| Problem in `supabase/migrations` | Fix in these files |
|---|---|
| Migrations from 20251014 to 20251018 seed `tools`/`morph_styles` with hardcoded production admin user IDs (or "the first auth user") | The seed moved to `04` and points at your admin user |
| `20251117174144` and `20251125054142` reference `sequence_emails`/`email_sequences` before `20251126…` creates them | The final schema is dumped, so order doesn't matter |
| `user_scheduled_posts` was created by hand on the live database (no migration) | Included in `02`, with its 3 RLS policies |
| `20260729000000_video_credit_topup.sql` alters `user_video_plans.video_credits`, which no migration adds | Column added (`integer NOT NULL DEFAULT 0`) |
| `20260215135805`/`20260215135932` drop share-link policies that only existed on the live database | Skipped (the end state is the same) |
| `cron` job `reset-marc-video-limit-may` was a one-off for a single user | Left out |

`credit_purchases` and `user_video_plans.video_credits` come from the
credit top-up migration. They are not in the live generated types yet, which
suggests that migration was never applied to production.
