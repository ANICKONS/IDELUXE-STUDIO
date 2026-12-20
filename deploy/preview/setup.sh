#!/usr/bin/env bash
# The preview copy of the site (README → «Превью»): preview.ideluxe.pro, a second app next to the
# live one — its own user, folders, settings, empty database, service (port 3001) and nginx file.
# It can't read the live site's database or settings, and nothing of the live site is changed.
# Run as root from an unpacked copy of the project: npm run deploy:preview -- --setup does it.
# Needs the server set up for the live site first (deploy/setup-server.sh: Node, nginx, certbot).
# Safe to run again: adds what's missing, never touches the preview's database or settings file.
set -euo pipefail
NAME="${PREVIEW_DOMAIN:-preview.ideluxe.pro}"
APP_USER=ideluxe-preview
BASE=/srv/ideluxe-preview
ENV_DIR=/etc/ideluxe-preview
ENV_FILE="$ENV_DIR/preview.env"
HERE="$(cd "$(dirname "$0")" && pwd)"
step() { printf '\n== %s\n' "$*"; }

for tool in node nginx certbot dig; do
  command -v "$tool" >/dev/null || { echo "$tool is missing: set the server up for the live site first (npm run deploy -- --setup)" >&2; exit 1; }
done

step "Preview user, folders, settings"
id "$APP_USER" >/dev/null 2>&1 || useradd --system --home-dir "$BASE" --shell /usr/sbin/nologin "$APP_USER"
install -d -o "$APP_USER" -g "$APP_USER" -m 750 "$BASE" "$BASE/releases" "$BASE/data"
install -d -o root -g "$APP_USER" -m 750 "$ENV_DIR"
if [[ ! -f "$ENV_FILE" ]]; then
  (
    umask 077
    # The bare minimum: no sign-in keys, bot, assistant or admins — the preview is for looking at
    # the site; its sign-in buttons say the methods are off
    cat > "$ENV_FILE" <<EOF
# IDELUXE preview: read by the preview's service and its build (deploy/preview/release.sh).
# NEXT_PUBLIC_* are baked in at build time: after a change, npm run deploy:preview.
NEXT_PUBLIC_SITE_URL=https://$NAME
NEXT_PUBLIC_MEDIA_URL=
NEXT_PUBLIC_SAMPLE_REVIEWS=
NEXT_PUBLIC_NEW_YEAR=
NEXT_TELEMETRY_DISABLED=1
DATABASE_PATH=$BASE/data/preview.sqlite
BETTER_AUTH_SECRET='$(openssl rand -base64 32)'
TRUSTED_PROXY_HOPS=1
EOF
  )
  chown root:"$APP_USER" "$ENV_FILE"
  chmod 640 "$ENV_FILE"
  echo "created $ENV_FILE"
fi

step "Preview service"
install -m 644 "$HERE/ideluxe-preview.service" /etc/systemd/system/
systemctl daemon-reload
# Starts with the preview's first release
systemctl enable ideluxe-preview.service >/dev/null

step "nginx and HTTPS for $NAME"
install -d -m 755 /var/www/letsencrypt
install -d -m 750 "$ENV_DIR/nginx"
install -m 644 "$HERE/nginx-proxy.conf" /etc/nginx/snippets/ideluxe-preview-proxy.conf
install -m 644 "$HERE/nginx-http.conf" "$HERE/nginx-https.conf" "$ENV_DIR/nginx/"
install -m 755 "$HERE/https.sh" /usr/local/sbin/ideluxe-preview-https
PREVIEW_DOMAIN="$NAME" /usr/local/sbin/ideluxe-preview-https

echo
echo "Preview ready to take releases: npm run deploy:preview"
