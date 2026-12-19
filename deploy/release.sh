#!/usr/bin/env bash
# Puts a new version of the site live (run as root by npm run deploy):
#   bash deploy/release.sh /tmp/ideluxe-release.tgz
# Unpacks the archive into a new folder in /srv/ideluxe/releases, installs and builds it as the
# app user with the production settings, points /srv/ideluxe/current at it and restarts the site.
# If the new version doesn't answer within a minute, the previous one comes back. The last 3
# releases stay on disk.
set -euo pipefail

ARCHIVE="$1"
BASE=/srv/ideluxe
APP_USER=ideluxe
ENV_FILE=/etc/ideluxe/ideluxe.env
DIR="$BASE/releases/$(date +%Y%m%d-%H%M%S)"

step() { printf '\n== %s\n' "$*"; }
# The app user with its own home (npm's cache lives there), keeping the settings loaded below
as_app() { runuser -u "$APP_USER" -- env HOME="$BASE" "$@"; }
healthy() {
  for _ in $(seq 1 60); do
    [[ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/)" == 200 ]] && return 0
    sleep 1
  done
  return 1
}
point_to() { ln -sfn "$1" "$BASE/current.new" && mv -Tf "$BASE/current.new" "$BASE/current"; }

step "Unpacking into $DIR"
install -d -o "$APP_USER" -g "$APP_USER" -m 750 "$DIR"
# A failed build leaves nothing behind
trap 'echo "Release failed, the site keeps the version it had" >&2; rm -rf "$DIR"' ERR
tar -xzf "$ARCHIVE" -C "$DIR" --no-same-owner
chown -R "$APP_USER:$APP_USER" "$DIR"
cd "$DIR"

# The production settings: NEXT_PUBLIC_* are baked into the build
set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a

step "Installing packages"
as_app npm ci --no-audit --no-fund --prefer-offline --loglevel=error

step "Building"
as_app npm run build

step "Backing up the database"
# A new version may bring the schema up to date on its first request: keep the state before it
systemctl start ideluxe-backup.service || echo "Backup failed, going on" >&2

step "Switching over"
trap - ERR
PREV="$(readlink -f "$BASE/current" 2>/dev/null || true)"
point_to "$DIR"
systemctl restart ideluxe
if ! healthy; then
  echo "The new version doesn't answer:" >&2
  journalctl -u ideluxe -n 40 --no-pager >&2 || true
  if [[ -n "$PREV" && -d "$PREV" && "$PREV" != "$DIR" ]]; then
    echo "Back to $PREV" >&2
    point_to "$PREV"
    systemctl restart ideluxe
  fi
  exit 1
fi

# The Telegram bot: webhook, commands, description (scripts/bot-setup.mjs); the site is live either way
(cd "$DIR" && as_app node scripts/bot-setup.mjs) || echo "Bot setup failed, the site is live: npm run env:push retries it" >&2

# Older releases go, the last 3 stay (the current one is the newest)
ls -1dt "$BASE"/releases/*/ | tail -n +4 | xargs -r rm -rf
rm -f "$ARCHIVE"
echo
echo "Live: $DIR"
