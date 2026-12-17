#!/usr/bin/env bash
# Vibe: one-time setup on a fresh Ubuntu/Debian server.
# Run from inside the cloned project folder:  sudo bash setup-server.sh
set -e
APP_DIR="$(cd "$(dirname "$0")" && pwd)"
PORT=3000

if [ "$(id -u)" != "0" ]; then echo "Run with sudo: sudo bash setup-server.sh"; exit 1; fi
if ! command -v apt-get >/dev/null; then echo "This script needs Ubuntu or Debian."; exit 1; fi

read -rp "Your domain without https (for example vibe.xyz): " DOMAIN
read -rp "Email for the HTTPS certificate: " EMAIL

echo "== Installing Node.js 20, PostgreSQL, nginx, certbot =="
apt-get update -y
apt-get install -y curl ca-certificates gnupg nginx postgresql certbot python3-certbot-nginx ufw
if ! node -v 2>/dev/null | grep -qE '^v(2[0-9]|[3-9][0-9])'; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
npm install -g pm2

echo "== Creating the database =="
DB_PASS="$(tr -dc 'A-Za-z0-9' </dev/urandom | head -c 32)"
sudo -u postgres psql -tc "select 1 from pg_roles where rolname='vibe'" | grep -q 1 \
  || sudo -u postgres psql -c "create user vibe with password '$DB_PASS';"
sudo -u postgres psql -c "alter user vibe with password '$DB_PASS';"
sudo -u postgres psql -tc "select 1 from pg_database where datname='vibe'" | grep -q 1 \
  || sudo -u postgres psql -c "create database vibe owner vibe;"

echo "== Installing the app =="
cd "$APP_DIR"
npm ci --omit=dev || npm install --omit=dev

if [ ! -f .env ]; then
  ADMIN="$(tr -dc 'A-Za-z0-9' </dev/urandom | head -c 40)"
  cat > .env <<EOF
DATABASE_URL=postgres://vibe:$DB_PASS@localhost:5432/vibe
PORT=$PORT
SITE_URL=https://$DOMAIN
ADMIN_KEY=$ADMIN
OPENROUTER_API_KEY=PASTE_HERE
SOLANA_RPC_URL=PASTE_HERE
MINT_ADDRESS=
TEST_BALANCES=
EXCLUDE_WALLETS=
MIN_HOLD=500000
PAYOUT_EVERY_MINUTES=10
DRIP_PERCENT=10
DAILY_CAP_USD=50
EOF
  chmod 600 .env
  echo
  echo "A settings file was created. Paste your OpenRouter key and Helius link into it now."
  echo "Your new ADMIN_KEY is saved inside it (line ADMIN_KEY=...)."
  read -rp "Press Enter to open it in the editor (save with Ctrl+O, Enter, then exit with Ctrl+X)..."
  nano .env
else
  sed -i "s|^DATABASE_URL=.*|DATABASE_URL=postgres://vibe:$DB_PASS@localhost:5432/vibe|" .env
fi

echo "== Starting the app and keeping it running =="
pm2 delete vibe >/dev/null 2>&1 || true
pm2 start "node --env-file=.env server.js" --name vibe --cwd "$APP_DIR"
pm2 save
pm2 startup systemd -u root --hp /root >/dev/null

echo "== nginx in front of the app =="
cat > /etc/nginx/sites-available/vibe <<EOF
server {
  listen 80;
  server_name $DOMAIN www.$DOMAIN;
  client_max_body_size 2m;
  location / {
    proxy_pass http://127.0.0.1:$PORT;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Real-IP \$remote_addr;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
    proxy_read_timeout 180s;
  }
}
EOF
ln -sf /etc/nginx/sites-available/vibe /etc/nginx/sites-enabled/vibe
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

echo "== Firewall: only SSH and web =="
ufw allow OpenSSH >/dev/null; ufw allow 'Nginx Full' >/dev/null; ufw --force enable >/dev/null

echo "== HTTPS certificate =="
if certbot --nginx -d "$DOMAIN" -d "www.$DOMAIN" -m "$EMAIL" --agree-tos -n --redirect; then
  echo "HTTPS is on."
else
  echo "Could not get the certificate yet. Usually the domain is not pointing to this server yet."
  echo "When it is, run:  sudo certbot --nginx -d $DOMAIN -d www.$DOMAIN -m $EMAIL --agree-tos -n --redirect"
fi

echo
echo "Done. Check:  pm2 logs vibe   (Ctrl+C to leave)"
echo "Site: https://$DOMAIN"
