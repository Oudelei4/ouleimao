---
name: Stale deployment build (silent)
description: When live prod serves old routes (some endpoints 404) despite a "successful build", suspect a stale build that was never re-published.
---

# Stale deployment build can serve old code silently

When the live deployment serves SOME routes (e.g. `/api/healthz` 200) but newer
routes 404, and `getDeploymentInfo().hasSuccessfulBuild === true`, do NOT assume
the build chain is broken. The most common cause is that **no new build was ever
created** — the last Publish predates the new code.

**Why:** `hasSuccessfulBuild=true` only means *some* past build succeeded; it does
not mean a recent one ran. A user clicking around the Publish UI without actually
completing a new publish leaves the old image serving for weeks. Observed: live
build stuck ~1 month old while source had moved on; only old routes existed in prod.

**How to apply:**
1. Run `listDeploymentBuilds({limit})` and look at `timeCreated` of the newest
   build. If it's old, the chain is fine — the user just needs to actually Publish.
   `getDeploymentBuild(id)` logs are often purged (0 lines) for old builds, so rely
   on the date, not the logs.
2. Confirm the chain is correct independently: a fresh local build + running the
   prod `run` command (`node dist/index.mjs` with `PORT` + `NODE_ENV=production`)
   should serve all routes. If it does, the source/build is fine.
3. In a pnpm-workspace artifact deployment, build/run live in each artifact's
   `.replit-artifact/artifact.toml` (`[services.production.build|run]`), NOT in
   `.replit`. `esbuild` has no cross-process cache; `build.mjs` here already
   `rm -rf dist` before rebuilding, so a real publish is always fresh.
4. The agent cannot trigger a publish — call `suggestDeploy()` and tell the user to
   click Publish, then re-verify a NEW build (today's date) appears.

**Footgun:** running a local test server on an ad-hoc port (e.g. `PORT=9099`) makes
Replit auto-insert a `[[ports]]` block into `.replit`, which you then cannot remove
via direct edit (port mappings are tool-owned). Prefer reusing an already-mapped
local port for diagnostics, or just leave the benign stray mapping.
