---
name: Git push from workspace
description: How to commit and push in this repl — no git identity is configured, and branch names contain '#'.
---

# Git push from workspace

`git commit` fails here — no author identity is configured.

**Commit / merge / any commit-creating op:** all fail with "Committer identity unknown". Note `git merge` — even `git merge --no-commit` — aborts UPFRONT with exit 128 before touching any files when no identity is set. Fix once per repo: `git config user.email "agent@replit.com"; git config user.name "Replit Agent"` (then merge/commit normally), or inline `git -c user.name="Replit Agent" -c user.email="agent@replit.com" commit -m "..."`.
**Push:** use the `gitPush` callback (CodeExecution): `gitPush({})` pushes the current branch to its upstream. It auto-detects the GitHub connection/credentials from the `origin` remote. Do NOT pass `connectionId` or `commitMessage` — those params do not exist; `gitPush` only pushes already-made commits, so commit separately first.
**Pushing current work to a NEW / differently-named remote branch:** `gitPush({ branch: "<name>" })` FAILS when the current branch already tracks a different upstream — `CLI_ERROR: current branch already tracks origin/<x>; cannot publish <y>`. Workaround: get ONTO the target branch, then `gitPush({})` (pushes the current branch to its own upstream). For a brand-new branch: `git checkout -b <name>` at the target commit. To fast-forward an EXISTING branch onto another branch's commit before pushing: `git branch -f <target> <src>` then `git checkout <target>` (confirm FF first with `git merge-base --is-ancestor <target-old> <src>`). Either way finish with `git checkout -` to return.
**Plain git has no credentials:** `git push` / `git ls-remote` against origin fail with "Password authentication is not supported" — only the `gitPush` callback is authenticated. Confirm a push via the callback's `success:true` return, not `git ls-remote`.
**Never stage/commit `attached_assets/`:** that dir holds per-branch uploaded reference images (deliverable screenshots, mockups), not app code -- keep it OUT of every commit/push. Stage explicit code paths only; never `git add -A` / `git add .` (which would sweep in the untracked uploads). (Explicit user rule, 2026-07-17.)
**Subagents share the git working tree:** a `code-review`/architect (or any) subagent runs in the SAME repo checkout and may snapshot the current branch at start and restore it when it finishes. Running `git checkout <other>` in PARALLEL (same response) with a subagent RACES — the subagent can restore HEAD to the pre-checkout branch, so your later commits silently land on the wrong branch. Do branch switches in their OWN turn, before/after subagent calls (never batched alongside one), and re-verify `git branch` before committing.
**Why:** the per-repl signature is `gitPush({ branch?, force?, provider? })` (per the git-remote skill). Branch names in this repl routinely contain `#` (e.g. `ui/vsl-generator#86bayvpd0`), which plain `git push`/URL handling can mangle; the callback pushes them reliably.
