#!/usr/bin/env bash
# Pull the newest files from GitHub and restart the site:  bash update.sh
set -e
cd "$(dirname "$0")"
git pull
npm ci --omit=dev || npm install --omit=dev
pm2 restart vibe
echo "Updated. Logs: pm2 logs vibe"
