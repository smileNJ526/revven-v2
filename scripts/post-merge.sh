#!/bin/bash
# Post-merge setup — runs automatically after each task merge.
#
# Keeps node_modules in sync with the merged package.json / package-lock.json so
# any dependency a task added is installed before the dev workflow is restarted.
# Idempotent (safe to re-run) and non-interactive (stdin is closed during merge,
# so this must never prompt).
set -euo pipefail

echo "post-merge: installing npm dependencies…"
npm install --no-audit --no-fund

echo "post-merge: done."
