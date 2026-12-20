#!/usr/bin/env bash
# nginx for the preview (installed as /usr/local/sbin/ideluxe-preview-https by
# deploy/preview/setup.sh; every preview release runs it too): plain http until the certificate
# exists, then https. Gets the certificate (Let's Encrypt) once the name points at this server on
# the domain's own DNS servers. Renewals: certbot.timer.
# Writes only the preview's own nginx file; a config nginx rejects is taken back at once, so the
# live site's nginx never ends up broken.
set -euo pipefail
NAME="${PREVIEW_DOMAIN:-preview.ideluxe.pro}"
TPL=/etc/ideluxe-preview/nginx
CONF=/etc/nginx/sites-available/ideluxe-preview.conf
LINK=/etc/nginx/sites-enabled/ideluxe-preview.conf
CERT="/etc/letsencrypt/live/$NAME/fullchain.pem"

site() {
  local new old
  new="$(sed "s/__NAME__/$NAME/g" "$TPL/$1")"
  old="$(cat "$CONF" 2>/dev/null || true)"
  if [[ "$new" == "$old" && -L "$LINK" ]]; then return 0; fi
  printf '%s\n' "$new" > "$CONF"
  ln -sfn ../sites-available/ideluxe-preview.conf "$LINK"
  if ! nginx -t -q; then
    echo "nginx rejected the preview's config: taken back" >&2
    if [[ -n "$old" ]]; then printf '%s\n' "$old" > "$CONF"; else rm -f "$LINK" "$CONF"; fi
    exit 1
  fi
  systemctl reload nginx
  echo "nginx: preview, $1"
}

if [[ -f "$CERT" ]]; then
  site nginx-https.conf
  echo "Preview: https://$NAME"
  exit 0
fi
site nginx-http.conf
# Asked at the domain's own DNS server: public resolvers may keep "no such name" for a while
mine=" $(hostname -I) "
ns="$(dig +short NS "${NAME#*.}" | head -n 1)"
ip="$(dig +short A "$NAME" ${ns:+@"$ns"} | tail -n 1)"
if [[ -n "$ip" && "$mine" == *" $ip "* ]]; then
  certbot certonly --webroot -w /var/www/letsencrypt -d "$NAME" \
    --non-interactive --agree-tos --register-unsafely-without-email \
    --deploy-hook "systemctl reload nginx"
  site nginx-https.conf
  echo "Preview: https://$NAME"
else
  echo "HTTPS: $NAME doesn't point at this server yet (${ns:-local DNS} answers '${ip:-nothing}'): run this again once the DNS record is in"
fi
