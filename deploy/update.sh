#!/usr/bin/env bash
# Deploy the latest code: pull, rebuild, restart. Migrations run automatically on start.
# Run from the cloned repository:  sudo bash deploy/update.sh
set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DEPLOY_DIR/.."

# The repository may be owned by the login user while this script runs as root.
git config --global --add safe.directory "$(pwd)" 2>/dev/null || true
git pull --ff-only
docker compose -f "$DEPLOY_DIR/docker-compose.yml" up -d --build
docker image prune -f >/dev/null
docker compose -f "$DEPLOY_DIR/docker-compose.yml" ps
