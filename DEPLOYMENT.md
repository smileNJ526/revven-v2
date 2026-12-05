# Deployment

The app is a static Vite build. **Two deploy targets, one pipeline** —
[deploy.yml](.github/workflows/deploy.yml) handles validation and both deploys.

| Branch    | Deployed by                     | Target                                  | Config                |
| --------- | ------------------------------- | --------------------------------------- | --------------------- |
| `staging` | GitHub Actions (`deploy-staging`) | GCE VM `staging-revven-prompter-environment` | nginx on the VM  |
| `main`    | GitHub Actions (`deploy-production` → `release`) | Fly app `revven-prompter-production` | `fly.production.toml` |

## The pipeline

One workflow, four jobs:

```
validate ──┬── deploy-staging     (push, staging only) → GCE VM
           └── deploy-production  (push, main only)    → Fly.io → release
```

`validate` installs once and runs lint → `typecheck:v2` → tests with coverage →
build, then uploads `dist/` as an artifact. `deploy-staging` **downloads that
artifact** rather than rebuilding. Production is unaffected by the artifact —
Fly rebuilds in Docker with its own build args.

This replaced a split across `ci.yml` and `deploy.yml` that duplicated
everything on each staging push: `npm ci` ran 5×, `npm run build` 3×,
`typecheck:v2` 2×, across 5 jobs. It is now 1×/1×/1× across 2 jobs.

Triggers are `push` and `pull_request` on `main` and `staging` only. `feat/**`
pushes are deliberately not built — those commits get validated by the
pull_request run, so nothing is checked twice. Deploy jobs are additionally
gated on `github.event_name != 'pull_request'` so PRs validate without
deploying.

> **Cloudflare is no longer a deploy target.** The Workers Builds git
> integration must be disconnected in the Cloudflare dashboard (it is external
> to this repo — nothing here can disable it). `wrangler.jsonc` is left in place
> for whenever that target is revisited. A stale `cloudflare-deploy.yml` also
> survives on three abandoned branches (`backup-staging-201c5673`,
> `feat/integrate-proper-ticket-mapping-and-clickup-integration`,
> `feat/poc-os-type-browser-posthog-poc`); GitHub lists workflows from every
> branch, which is why "Cloudflare Deployment" still appears in the Actions
> sidebar. Deleting those branches clears it.

## Staging (Google Compute Engine)

The VM is an **e2-micro (964 MB RAM)** and cannot run the Vite build itself —
it only ever receives built assets. nginx serves `/var/www/revven-prompter`
directly on port 80, using the same SPA-fallback and immutable-asset rules as
[nginx.conf](nginx.conf) (retargeted from Fly's :8080).

Deploys land over SSH as the unprivileged `deploy` user, which owns the web
root and has no sudo rights. Its authorized key lives at
`/etc/ssh/authorized_keys.d/deploy` rather than `~/.ssh/authorized_keys`,
because the project has **OS Login enabled** and Google's guest agent
overwrites the in-home file. An sshd drop-in
(`/etc/ssh/sshd_config.d/60-local-keys.conf`) adds that directory to
`AuthorizedKeysFile`.

**Staging uses no GitHub secrets.** Both inputs are tracked in-repo:

| File                     | Purpose                                              |
| ------------------------ | ---------------------------------------------------- |
| `.env.staging`           | `VITE_*` build config, copied to `.env` before build |
| `deploy/gce_staging_key` | SSH private key for the `deploy` user on the VM      |

This is deliberate and **demo-only** — the instance is disposable, so once it is
deleted the key authenticates nothing. Do not carry this pattern to anything
that outlives the demo; see [deploy/README.md](deploy/README.md) for the
reasoning and the teardown steps.

A GCP firewall rule must allow ingress on **tcp:80** to the instance.

> This GCE setup is temporary — the instance is scheduled for deletion after
> the demo. See the Cloudflare note above: GCP is the only staging target in
> this pipeline now.

## Production (Fly.io)

Pushes to `main` run `validate`, then `deploy-production` builds the Docker
image on Fly's remote builder and deploys it. After a production deploy, the
`release` job tags the commit `v<run-number>` and publishes a GitHub release
with auto-generated notes. Deploys can also be triggered manually from the
Actions tab (workflow_dispatch).

> **Test step is still `continue-on-error`.** It was made non-blocking because
> `src/test/components/ContentCalendar.test.tsx` seeded legacy localStorage
> projects while the component had moved to Supabase. That suite now passes —
> 1514/1514 green locally — so the flag is likely safe to drop and make the
> suite a hard gate. Left as-is here so consolidating the workflows did not
> also change test policy; flip it deliberately.

## One-time setup (production / Fly.io)

1. **Create the Fly app** (name must match the `app` field in the toml file;
   if the name is taken, change it in the toml):

   ```sh
   fly apps create revven-prompter-production
   ```

   Note: app creation currently fails until the Fly account is verified
   (payment info / high-risk unlock).

2. **Create a deploy token** and add it to GitHub:

   ```sh
   fly tokens create deploy -a revven-prompter-production
   ```

   In the GitHub repo → Settings → Environments, create an environment named
   `production` and add these secrets:

   | Secret                          | Value                                      |
   | ------------------------------- | ------------------------------------------ |
   | `FLY_API_TOKEN`                 | the deploy token from above                |
   | `VITE_SUPABASE_URL`             | Supabase project URL                       |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable (anon) key            |
   | `VITE_SUPABASE_PROJECT_ID`      | Supabase project id                        |
   | `VITE_CHAT_API_URL`             | Railway chat backend URL                   |

   (Optional: add a required-reviewer protection rule on the `production`
   environment to gate prod deploys.)

3. Push to `main` — the pipeline takes it from there.

## Notes

- The `VITE_*` values are compiled into the client bundle at Docker build time
  (they are publishable client-side config, not server secrets). Changing them
  requires a redeploy.
- Supabase edge functions and migrations under `supabase/` are **not** deployed
  by this pipeline — deploy those with the Supabase CLI as before.
- nginx serves the SPA with an `index.html` fallback so client-side routes
  work on hard refresh; hashed `/assets/*` files are cached immutably.
