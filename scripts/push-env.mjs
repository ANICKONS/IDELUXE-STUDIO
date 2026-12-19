// Copies keys from .env.local into the server's settings (/etc/ideluxe/ideluxe.env) and restarts
// the site (README → «Сервер»):  npm run env:push
// Only the keys listed below and only filled ones: an empty value in .env.local never wipes the
// server's. The values go over SSH on stdin, so they don't show up in the terminal or in process
// lists. Then the Telegram bot is set up again (scripts/bot-setup.mjs: webhook, commands for the
// admins). NEXT_PUBLIC_* aren't here (baked in at build time: change them on the server, then
// npm run deploy); neither are the database path and BETTER_AUTH_SECRET, the server has its own.
// Server: DEPLOY_HOST (default root@2.26.162.66: by IP, so a deploy never depends on what DNS
// answers, and the server's key is checked against the one saved at the first connection).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const host = process.env.DEPLOY_HOST || "root@2.26.162.66";
const KEYS = [
  "TELEGRAM_CLIENT_ID",
  "TELEGRAM_CLIENT_SECRET",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "YANDEX_CLIENT_ID",
  "YANDEX_CLIENT_SECRET",
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_ADMIN_IDS",
  "ADMIN_EMAILS",
  "AI_API_KEY",
  "AI_BASE_URL",
  "AI_MODEL",
  "AI_EXTRA_BODY",
  "INTERNAL_API_SECRET",
  "KINESCOPE_DRM_USER",
  "KINESCOPE_DRM_PASSWORD",
  "KINESCOPE_API_TOKEN",
  "STORAGE_ENDPOINT",
  "STORAGE_REGION",
  "STORAGE_ACCESS_KEY",
  "STORAGE_SECRET_KEY",
];

/** KEY=value lines of .env.local; quotes around a value are dropped. */
const local = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .map((line) => line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/))
    .filter(Boolean)
    .map(([, k, v]) => [k, v.replace(/^(['"])(.*)\1$/, "$2")]),
);

const pairs = KEYS.filter((k) => local[k]).map((k) => [k, local[k]]);
if (!pairs.length) {
  console.log("Nothing to copy: the keys are empty in .env.local");
  process.exit(0);
}
const bad = pairs.find(([, v]) => v.includes("'") || /[\r\n]/.test(v));
if (bad) throw new Error(`${bad[0]}: a value with ' or a line break can't go into the server's settings`);

// On the server: each key replaces its line (or is added), values in single quotes; then a restart.
// The script and the KEY<TAB>value lines (a heredoc at its end) both come on stdin.
const remote = `set -euo pipefail
f=/etc/ideluxe/ideluxe.env
tmp=$(mktemp)
cp "$f" "$tmp"
while IFS=$'\\t' read -r k v; do
  grep -v "^$k=" "$tmp" > "$tmp.2" || true
  printf "%s='%s'\\n" "$k" "$v" >> "$tmp.2"
  mv "$tmp.2" "$tmp"
  echo "  $k"
done <<'__IDX_KEYS__'
${pairs.map(([k, v]) => `${k}\t${v}`).join("\n")}
__IDX_KEYS__
install -o root -g ideluxe -m 640 "$tmp" "$f"
rm -f "$tmp"
systemctl restart ideluxe
for _ in $(seq 1 30); do
  if [ "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/)" = 200 ]; then
    echo "Site restarted"
    cd /srv/ideluxe/current
    if [ -f scripts/bot-setup.mjs ]; then
      set -a; . "$f"; set +a
      runuser -u ideluxe -- node scripts/bot-setup.mjs || echo "Bot setup failed" >&2
    fi
    exit 0
  fi
  sleep 1
done
echo "The site doesn't answer after the restart: journalctl -u ideluxe -n 50" >&2
exit 1`;

console.log(`Copying to ${host}:`);
execFileSync("ssh", ["-o", "BatchMode=yes", host, "bash -s"], { input: remote + "\n", stdio: ["pipe", "inherit", "inherit"] });
