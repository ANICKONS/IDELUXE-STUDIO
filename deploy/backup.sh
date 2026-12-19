#!/usr/bin/env bash
# Nightly copy of the site's database (ideluxe-backup.timer, 04:00 Moscow time), run as the app
# user: SQLite's own .backup gives a consistent snapshot even while the site writes. Gzipped into
# /srv/ideluxe/backups, the last 14 stay. Run by hand: systemctl start ideluxe-backup
set -euo pipefail

DB=/srv/ideluxe/data/ideluxe.sqlite
DIR=/srv/ideluxe/backups
[[ -f "$DB" ]] || { echo "no database yet"; exit 0; }

OUT="$DIR/ideluxe-$(date +%Y%m%d-%H%M).sqlite"
sqlite3 "$DB" ".backup '$OUT'"
gzip -f "$OUT"
ls -1t "$DIR"/ideluxe-*.sqlite.gz | tail -n +15 | xargs -r rm -f
echo "saved $OUT.gz"
