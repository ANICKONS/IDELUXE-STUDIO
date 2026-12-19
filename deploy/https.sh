#!/usr/bin/env bash
# nginx for the site (installed as /usr/local/sbin/ideluxe-https by deploy/setup-server.sh): plain
# http until the HTTPS certificate exists, then https (templates in /etc/ideluxe/nginx).
# Gets the certificate (Let's Encrypt) once the domain and www point at this server on the domain's
# own DNS servers. Until then ideluxe-https.timer runs it every 15 minutes; once HTTPS is on, the
# timer switches itself off. Renewals: certbot.timer.
set -euo pipefail

DOMAIN="${DOMAIN:-ideluxe.pro}"
TPL=/etc/ideluxe/nginx
CERT="/etc/letsencrypt/live/$DOMAIN/fullchain.pem"

# Writes the site's nginx config from a template; reloads nginx only if it changed
site() {
  local new
  new="$(sed "s/__DOMAIN__/$DOMAIN/g" "$TPL/$1")"
  if [[ "$new" != "$(cat /etc/nginx/sites-available/ideluxe.conf 2>/dev/null)" ]]; then
    printf '%s\n' "$new" > /etc/nginx/sites-available/ideluxe.conf
    ln -sfn ../sites-available/ideluxe.conf /etc/nginx/sites-enabled/ideluxe.conf
    nginx -t -q
    systemctl reload-or-restart nginx
    echo "nginx: $1"
  fi
}
done_https() {
  site nginx-https.conf
  systemctl disable --now ideluxe-https.timer >/dev/null 2>&1 || true
  echo "HTTPS on: https://$DOMAIN"
}

[[ -f "$CERT" ]] && { done_https; exit 0; }
site nginx-http.conf

# Asked at the domain's own DNS server: public resolvers may keep the old address for a day
mine=" $(hostname -I) "
ns="$(dig +short NS "$DOMAIN" | head -n 1)"
points_here() {
  local ip
  ip="$(dig +short A "$1" ${ns:+@"$ns"} | tail -n 1)"
  [[ -n "$ip" && "$mine" == *" $ip "* ]]
}
# The timer stays on until HTTPS works: a failed check (Let's Encrypt still seeing the old
# address) is tried again in 15 minutes
systemctl enable --now ideluxe-https.timer >/dev/null
if points_here "$DOMAIN" && points_here "www.$DOMAIN"; then
  certbot certonly --webroot -w /var/www/letsencrypt -d "$DOMAIN" -d "www.$DOMAIN" \
    --non-interactive --agree-tos --register-unsafely-without-email \
    --deploy-hook "systemctl reload nginx"
  done_https
else
  echo "HTTPS: $DOMAIN or www.$DOMAIN doesn't point at this server yet (${ns:-local DNS}); trying again in 15 minutes"
fi
