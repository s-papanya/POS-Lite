#!/usr/bin/env bash
# One-time setup for a fresh Ubuntu 24.04 server (e.g. AWS Lightsail). Safe to run again.
# Run from the cloned repository:  sudo bash deploy/setup.sh
set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "Please run with sudo: sudo bash deploy/setup.sh" >&2
  exit 1
fi

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="$DEPLOY_DIR/.env"

# 1. Swap: keeps a 1 GB server from running out of memory during the Docker build.
if ! swapon --show | grep -q '/swapfile'; then
  echo "==> Adding 1 GB swap"
  fallocate -l 1G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# 2. Docker and the compose plugin from Ubuntu's own repositories.
if ! command -v docker >/dev/null || ! docker compose version >/dev/null 2>&1; then
  echo "==> Installing Docker"
  apt-get update -q
  DEBIAN_FRONTEND=noninteractive apt-get install -y -q docker.io docker-compose-v2
  systemctl enable --now docker
fi

# 3. Settings: generated once, then kept.
if [[ ! -f "$ENV_FILE" ]]; then
  echo "==> Creating $ENV_FILE"
  public_ip="$(curl -fsS https://checkip.amazonaws.com | tr -d '[:space:]')"
  domain="${DOMAIN:-${public_ip//./-}.sslip.io}"
  umask 077
  cat > "$ENV_FILE" <<EOF
DOMAIN=$domain
POSTGRES_PASSWORD=$(openssl rand -hex 24)
EOF
fi
mkdir -p "$DEPLOY_DIR/backups"

# 4. Build and start (database migrations run automatically when the app starts).
echo "==> Building and starting"
docker compose -f "$DEPLOY_DIR/docker-compose.yml" up -d --build

domain="$(grep '^DOMAIN=' "$ENV_FILE" | cut -d= -f2-)"
cat <<EOF

Done. The site will be at: https://$domain
(the HTTPS certificate can take a minute on first start)

Next, create your admin account:
  sudo docker compose -f $DEPLOY_DIR/docker-compose.yml exec app node dist/scripts/create-user.js --admin <username> <display name>
EOF
