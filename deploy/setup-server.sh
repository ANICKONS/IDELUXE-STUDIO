#!/usr/bin/env bash
# Server setup for IDELUXE on Ubuntu 24.04 (README → «Сервер»). Run as root from an unpacked
# copy of the project: bash deploy/setup-server.sh (npm run deploy -- --setup does it for you).
# Safe to run again: it adds what's missing, never touches the database or an existing env file,
# and gets the HTTPS certificate as soon as the domain points at this server.
set -euo pipefail

DOMAIN="${DOMAIN:-ideluxe.pro}"
APP_USER=ideluxe
BASE=/srv/ideluxe
ENV_FILE=/etc/ideluxe/ideluxe.env
HERE="$(cd "$(dirname "$0")" && pwd)"
export DEBIAN_FRONTEND=noninteractive

step() { printf '\n== %s\n' "$*"; }

step "Packages"
apt-get update -q
apt-get upgrade -y -q -o Dpkg::Options::=--force-confdef -o Dpkg::Options::=--force-confold
apt-get install -y -q nginx ufw sqlite3 certbot bind9-dnsutils curl ca-certificates unattended-upgrades
# Security updates install themselves every day
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
EOF

step "Node.js 24"
if ! command -v node >/dev/null || [[ "$(node -p 'process.versions.node.split(".")[0]')" != 24 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y -q nodejs
fi
node -v

step "Swap 2 GB (the build needs more than the server's memory)"
if ! swapon --show=NAME --noheadings | grep -qx /swapfile; then
  [[ -f /swapfile ]] || { fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile; }
  swapon /swapfile
fi
grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
echo 'vm.swappiness=10' > /etc/sysctl.d/90-ideluxe.conf
sysctl -q -p /etc/sysctl.d/90-ideluxe.conf

step "Time zone: Moscow"
timedatectl set-timezone Europe/Moscow

step "App user, folders, settings"
id "$APP_USER" >/dev/null 2>&1 || useradd --system --home-dir "$BASE" --shell /usr/sbin/nologin "$APP_USER"
install -d -o "$APP_USER" -g "$APP_USER" -m 750 "$BASE" "$BASE/releases" "$BASE/data" "$BASE/backups"
install -d -o root -g "$APP_USER" -m 750 /etc/ideluxe
if [[ ! -f "$ENV_FILE" ]]; then
  (
    umask 077
    cat > "$ENV_FILE" <<EOF
# IDELUXE: production settings, what each one does is in .env.example.
# Read by the site (systemd) and by the build (deploy/release.sh). After a change:
# NEXT_PUBLIC_* are baked in at build time, so npm run deploy; others: systemctl restart ideluxe.
# Values with spaces or quotes go in single quotes.
NEXT_PUBLIC_SITE_URL=https://$DOMAIN
NEXT_PUBLIC_MEDIA_URL=
NEXT_PUBLIC_SAMPLE_REVIEWS=
NEXT_PUBLIC_NEW_YEAR=
NEXT_TELEMETRY_DISABLED=1

DATABASE_PATH=$BASE/data/ideluxe.sqlite
BETTER_AUTH_SECRET='$(openssl rand -base64 32)'
ADMIN_EMAILS=${ADMIN_EMAILS:-}
TRUSTED_PROXY_HOPS=1

GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
TELEGRAM_CLIENT_ID=
TELEGRAM_CLIENT_SECRET=
YANDEX_CLIENT_ID=
YANDEX_CLIENT_SECRET=
TELEGRAM_BOT_TOKEN=
TELEGRAM_ADMIN_IDS=

AI_API_KEY=
AI_BASE_URL=https://api.deepseek.com
AI_MODEL=deepseek-flash
AI_EXTRA_BODY='{"thinking":{"type":"disabled"}}'
CHAT_USER_DAILY_LIMIT=100
CHAT_DAILY_LIMIT=300
CHAT_GLOBAL_DAILY_LIMIT=1500

INTERNAL_API_SECRET=
KINESCOPE_DRM_USER=
KINESCOPE_DRM_PASSWORD=
EOF
  )
  chown root:"$APP_USER" "$ENV_FILE"
  chmod 640 "$ENV_FILE"
  echo "created $ENV_FILE"
fi

step "Site service and nightly database backup"
install -m 644 "$HERE/ideluxe.service" "$HERE/ideluxe-backup.service" "$HERE/ideluxe-backup.timer" \
  "$HERE/ideluxe-https.service" "$HERE/ideluxe-https.timer" /etc/systemd/system/
install -m 755 "$HERE/backup.sh" /usr/local/sbin/ideluxe-backup
systemctl daemon-reload
# The site itself starts with its first release (deploy/release.sh)
systemctl enable ideluxe.service >/dev/null
systemctl enable --now ideluxe-backup.timer >/dev/null

step "Firewall: SSH, HTTP and HTTPS only"
ufw allow OpenSSH >/dev/null
ufw allow 'Nginx Full' >/dev/null
ufw --force enable >/dev/null
ufw status | head -n 8

step "SSH: keys only"
if [[ -s /root/.ssh/authorized_keys ]]; then
  cat > /etc/ssh/sshd_config.d/00-ideluxe.conf <<'EOF'
# Sign-in with a key only (the first value read wins, so this file goes before the others)
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
EOF
  mkdir -p /run/sshd
  sshd -t
  systemctl try-reload-or-restart ssh
  sshd -T | grep -Ei '^(passwordauthentication|permitrootlogin) '
else
  echo "no key in /root/.ssh/authorized_keys: password sign-in left on"
fi

step "nginx and HTTPS"
install -d -m 755 /var/www/letsencrypt
install -d -m 750 /etc/ideluxe/nginx
install -m 644 "$HERE/nginx-proxy.conf" /etc/nginx/snippets/ideluxe-proxy.conf
sed "s/__DOMAIN__/$DOMAIN/g" "$HERE/nginx-tls.conf" > /etc/nginx/snippets/ideluxe-tls.conf
install -m 644 "$HERE/nginx-http.conf" "$HERE/nginx-https.conf" /etc/ideluxe/nginx/
install -m 755 "$HERE/https.sh" /usr/local/sbin/ideluxe-https
rm -f /etc/nginx/sites-enabled/default
# http now, https as soon as the certificate is there (ideluxe-https.timer keeps trying until then)
DOMAIN="$DOMAIN" /usr/local/sbin/ideluxe-https || echo "HTTPS: not yet, ideluxe-https.timer tries again every 15 minutes"

if [[ -f /var/run/reboot-required ]]; then
  echo
  echo "!! The system updates want a reboot: reboot (the site starts by itself)"
fi
echo
echo "Server ready."
