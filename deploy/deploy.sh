#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Yumnan Platform Production Deploy Script
# Backend  -> https://api.yumnan.com  (/var/www/yumnan/backend)
# Frontend -> https://yumnan.com      (/var/www/yumnan/frontend)
# ==============================================================================

APP_DIR="${APP_DIR:-/var/www/yumnan}"
cd "$APP_DIR"

echo "==> [1/4] Pulling latest main branch from GitHub..."
git fetch origin main
git reset --hard origin/main

echo "==> [2/4] Deploying Backend (api.yumnan.com)..."
cd "$APP_DIR/backend"
if [ ! -f .env ]; then
  cp .env.example .env
  echo "WARNING: Created backend/.env from .env.example — fill DB credentials & APP_KEY!"
fi
composer install --no-dev --optimize-autoloader --no-interaction
php artisan migrate --force
php artisan storage:link 2>/dev/null || true
php artisan config:cache
php artisan route:cache
php artisan view:cache

echo "==> [3/4] Deploying Frontend (yumnan.com)..."
cd "$APP_DIR/frontend"
if [ ! -f .env.local ]; then
  cp .env.example .env.local
fi
npm ci
NEXT_PUBLIC_API_URL="https://api.yumnan.com/api/v1" \
NEXT_PUBLIC_APP_URL="https://yumnan.com" \
npm run build

echo "==> [4/4] Reloading services (PM2 + Nginx)..."
cd "$APP_DIR"
if command -v pm2 >/dev/null 2>&1; then
  pm2 startOrReload deploy/ecosystem.config.cjs --update-env
  pm2 save
fi
if command -v nginx >/dev/null 2>&1; then
  sudo nginx -t && sudo systemctl reload nginx
fi

echo "==> Deployment complete! Frontend: https://yumnan.com | API: https://api.yumnan.com"
