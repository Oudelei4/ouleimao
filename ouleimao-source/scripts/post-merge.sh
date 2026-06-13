#!/bin/bash
set -e

# Kill lingering dev-server processes so new workflow instances can bind ports.
# Known localPorts: 8080 (api-server), 25087 (ai-jie-dan), 22312 (project-video)
echo "[post-merge] cleaning up stale server processes..."
pkill -9 -f "node.*dist/index\.mjs" 2>/dev/null || true
pkill -9 -f "vite --config"         2>/dev/null || true
pkill -9 -f "vite dev"              2>/dev/null || true
fuser -k 8080/tcp                   2>/dev/null || true
fuser -k 25087/tcp                  2>/dev/null || true
fuser -k 22312/tcp                  2>/dev/null || true
sleep 2
echo "[post-merge] ports freed"

pnpm install --frozen-lockfile

# push-force with piped newline so drizzle-kit never hangs on interactive prompt
printf '\n' | pnpm --filter @workspace/db run push-force 2>&1 | tail -10 || true

echo "[post-merge] done"
