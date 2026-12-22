#!/usr/bin/env bash
# Runs ON the VPS as root every 5 minutes (anshpath-domains.timer, set up by server-deploy.sh).
# White label stores: gives every approved store its web address with HTTPS.
#   <slug>.anshpath.com   free address (DNS: A record * -> this server)
#   the store's own domain, once its DNS points here
# Reads the names the API wrote to domains.txt and writes back the ones that work.
# The API is a normal user, so every name is checked again here. Only its own nginx file is touched.
set -euo pipefail
export LC_ALL=C
BASE="${ANSHPATH_BASE_DOMAIN:-anshpath.com}"
DATA=/var/lib/anshpath
WANT="$DATA/domains.txt"
LIVE="$DATA/domains-live.txt"
ACME=/var/www/anshpath/acme
STATE=/var/lib/anshpath-domains
CONF=/etc/nginx/sites-available/anshpath-stores.conf
LINK=/etc/nginx/sites-enabled/anshpath-stores.conf
BODY=/etc/nginx/anshpath-store.inc
CERTS=/etc/letsencrypt/live
MAX_NEW=5

exec 9>/run/anshpath-domains.lock
flock -n 9 || exit 0
[ -f "$WANT" ] && [ -f "$BODY" ] || exit 0
mkdir -p "$STATE"
MYIP="$(curl -s -4 -m 10 https://api.ipify.org || true)"
[ -n "$MYIP" ] || { echo "Could not read this server's address"; exit 0; }

# Names that belong to something else on this server are never taken over.
TAKEN="$(find /etc/nginx/sites-enabled /etc/nginx/conf.d -mindepth 1 -maxdepth 1 ! -name anshpath-stores.conf -exec cat {} + 2>/dev/null | grep -oE 'server_name[^;]*' | tr ' \t' '\n\n' | sort -u || true)"
names=()
while IFS= read -r n || [ -n "$n" ]; do
  [[ "$n" =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ ]] && [ "${#n}" -le 100 ] || continue
  case "$n" in "$BASE" | autozo.org | *.autozo.org) continue ;; esac
  if grep -qxF -- "$n" <<<"$TAKEN"; then continue; fi
  names+=("$n")
done < <(head -n 5000 "$WANT")

write_conf() {
  echo "# White label stores, written by anshpath-panels/store-domains.sh (do not edit by hand)"
  echo "server {"
  echo "    listen 80;"
  echo "    server_name *.$BASE${names[*]:+ ${names[*]}};"
  echo "    location ^~ /.well-known/acme-challenge/ { root $ACME; }"
  echo "    location / { return 301 https://\$host\$request_uri; }"
  echo "}"
  for n in "${names[@]}"; do
    [ -f "$CERTS/anshpath-store-$n/fullchain.pem" ] || continue
    cat <<BLOCK
server {
    listen 443 ssl;
    server_name $n;
    ssl_certificate $CERTS/anshpath-store-$n/fullchain.pem;
    ssl_certificate_key $CERTS/anshpath-store-$n/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    include $BODY;
}
BLOCK
  done
}

# The new file stays aside in $STATE until it differs; the old one is kept there to go back to.
apply() {
  local had=no
  write_conf > "$STATE/new.conf"
  if [ -L "$LINK" ] && cmp -s "$STATE/new.conf" "$CONF"; then return 0; fi
  if [ -f "$CONF" ]; then cp "$CONF" "$STATE/old.conf"; had=yes; fi
  cp "$STATE/new.conf" "$CONF"; ln -sfn "$CONF" "$LINK"
  if ! nginx -t 2>"$STATE/nginx.log"; then
    tail -5 "$STATE/nginx.log"
    if [ "$had" = yes ]; then cp "$STATE/old.conf" "$CONF"; else unlink "$LINK"; fi
    echo "nginx did not accept the store names, the old file is back"; exit 1
  fi
  systemctl reload nginx
}

apply
made=0
if command -v certbot >/dev/null; then
  for n in "${names[@]}"; do
    [ ! -f "$CERTS/anshpath-store-$n/fullchain.pem" ] || continue
    [ "$made" -lt "$MAX_NEW" ] || break
    ip="$(getent ahostsv4 "$n" | awk 'NR==1{print $1}' || true)"
    [ "$ip" = "$MYIP" ] || continue
    # After a failure wait 6 hours: Let's Encrypt blocks names that fail too often.
    if [ -n "$(find "$STATE" -maxdepth 1 -name "$n.failed" -mmin -360)" ]; then continue; fi
    made=$((made + 1))
    if certbot certonly --webroot -w "$ACME" -d "$n" --cert-name "anshpath-store-$n" \
        --non-interactive --agree-tos --register-unsafely-without-email --deploy-hook 'systemctl reload nginx' >"$STATE/last.log" 2>&1; then
      echo "HTTPS is on for $n"
    else
      touch "$STATE/$n.failed"; echo "No certificate for $n yet"; tail -4 "$STATE/last.log"
    fi
  done
fi
apply

for n in "${names[@]}"; do if [ -f "$CERTS/anshpath-store-$n/fullchain.pem" ]; then echo "$n"; fi; done > "$STATE/live.txt"
# mv replaces the name itself, so a link placed there by the API user is not followed.
if ! cmp -s "$STATE/live.txt" "$LIVE"; then install -m 644 "$STATE/live.txt" "$STATE/live.new" && mv -Tf "$STATE/live.new" "$LIVE"; fi
