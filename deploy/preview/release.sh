#!/usr/bin/env bash
# Puts a new version of the preview live (run as root by npm run deploy:preview):
#   bash deploy/preview/release.sh /tmp/ideluxe-preview.tgz
# Like deploy/release.sh, for the preview copy: its own folders, settings and service; the live
# site isn't touched. The install and the build run at a lower priority, so the live site keeps
# the CPU. No database backup (the preview's database is a throwaway) and no bot setup (the
# preview has no bot). If the new version doesn't answer within a minute, the previous one comes
# back. The last 2 releases stay. Ends with the HTTPS step (it gets the certificate once the DNS
# record is in).
set -euo pipefail
ARCHIVE="$1"
BASE=/srv/ideluxe-preview
APP_USER=ideluxe-preview
ENV_FILE=/etc/ideluxe-preview/preview.env
PORT=3001
DIR="$BASE/releases/$(date +%Y%m%d-%H%M%S)"
step() { printf '\n== %s\n' "$*"; }
[[ -f "$ENV_FILE" ]] || { echo "The preview isn't set up yet: npm run deploy:preview -- --setup" >&2; exit 1; }
as_app() { runuser -u "$APP_USER" -- env HOME="$BASE" nice -n 10 "$@"; }
healthy() {
  for _ in $(seq 1 60); do
    [[ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/")" == 200 ]] && return 0
    sleep 1
  done
  return 1
}
point_to() { ln -sfn "$1" "$BASE/current.new" && mv -Tf "$BASE/current.new" "$BASE/current"; }

step "Unpacking into $DIR"
install -d -o "$APP_USER" -g "$APP_USER" -m 750 "$DIR"
trap 'echo "Preview release failed, the preview keeps the version it had" >&2; rm -rf "$DIR"' ERR
tar -xzf "$ARCHIVE" -C "$DIR" --no-same-owner
chown -R "$APP_USER:$APP_USER" "$DIR"
cd "$DIR"
set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a

step "Installing packages"
as_app npm ci --no-audit --no-fund --prefer-offline --loglevel=error
step "Building"
as_app npm run build

step "Switching over"
trap - ERR
PREV="$(readlink -f "$BASE/current" 2>/dev/null || true)"
point_to "$DIR"
systemctl restart ideluxe-preview
if ! healthy; then
  echo "The new preview doesn't answer:" >&2
  journalctl -u ideluxe-preview -n 40 --no-pager >&2 || true
  if [[ -n "$PREV" && -d "$PREV" && "$PREV" != "$DIR" ]]; then
    echo "Back to $PREV" >&2
    point_to "$PREV"
    systemctl restart ideluxe-preview
  fi
  exit 1
fi
ls -1dt "$BASE"/releases/*/ | tail -n +3 | xargs -r rm -rf
rm -f "$ARCHIVE"

step "HTTPS"
/usr/local/sbin/ideluxe-preview-https || echo "HTTPS step failed, the preview answers on http meanwhile" >&2
echo
echo "Preview live: $DIR"
