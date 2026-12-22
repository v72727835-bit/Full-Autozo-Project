#!/usr/bin/env bash
# Runs ON the VPS as root. Puts the static änshpäth panels live on anshpath.com:
#   anshpath.com, www  -> store     admin.  -> admin     partner. -> partner
#   rider.             -> rider     app.    -> app (customer APK download)
# Only touches its own folder (/var/www/anshpath) and its own nginx file. autozo.org is
# checked before and after; on any problem the previous state is put back.
# HTTPS is added once DNS for all names points here (Let's Encrypt, webroot).
# Usage: server-deploy.sh <archive.tar.gz> <release-id>
set -euo pipefail
ARCHIVE="$1"; RELEASE="$2"
ROOT=/var/www/anshpath
ACME="$ROOT/acme"
CONF=/etc/nginx/sites-available/anshpath.conf
LINK=/etc/nginx/sites-enabled/anshpath.conf
CERT=/etc/letsencrypt/live/anshpath.com
HOSTS=(anshpath.com www.anshpath.com admin.anshpath.com partner.anshpath.com rider.anshpath.com app.anshpath.com)
SITES=(store:"anshpath.com www.anshpath.com" admin:admin.anshpath.com partner:partner.anshpath.com rider:rider.anshpath.com app:app.anshpath.com)

say() { printf '==> %s\n' "$*"; }
stop() { printf 'STOPPED: %s\n' "$*"; exit 3; }
code() { curl -sk -o /dev/null -m 15 -w '%{http_code}' --resolve "$2:$3:127.0.0.1" "$1://$2/" || true; }

[ -d /usr/local/cpanel ] && stop "cPanel-managed server, nothing changed"
command -v nginx >/dev/null || stop "nginx is not installed, nothing changed"
[ -d /etc/nginx/sites-enabled ] || stop "no sites-enabled folder, nothing changed"
nginx -t >/dev/null 2>&1 || stop "the existing nginx config already fails its test, nothing changed"
if grep -rlE 'server_name[^;]*anshpath\.com' /etc/nginx/ 2>/dev/null | grep -vxF -e "$CONF" -e "$LINK" | grep -q .; then
  stop "another nginx file already serves anshpath.com, nothing changed"
fi

AUTOZO_BEFORE="$(code https autozo.org 443)"
say "autozo.org before: $AUTOZO_BEFORE"

# --- files ---
OLD_RELEASE="$(readlink "$ROOT/current" 2>/dev/null || true)"
NEW_RELEASE="$ROOT/releases/$RELEASE"
mkdir -p "$ACME/.well-known/acme-challenge" "$NEW_RELEASE"
tar --no-same-owner -xzf "$ARCHIVE" -C "$NEW_RELEASE"
for s in store admin partner rider app; do
  [ -s "$NEW_RELEASE/$s/index.html" ] || stop "$s/index.html is missing in the archive, live site not changed"
done
chmod -R a+rX "$ROOT"

# --- config ---
BACKUP="$(mktemp)"; HAD_CONF=no
if [ -f "$CONF" ]; then cp -a "$CONF" "$BACKUP"; HAD_CONF=yes; fi

restore() {
  say "Restoring the previous state"
  if [ "$HAD_CONF" = yes ]; then cp -a "$BACKUP" "$CONF"; else rm -f "$CONF" "$LINK"; fi
  if [ -n "$OLD_RELEASE" ]; then ln -sfn "$OLD_RELEASE" "$ROOT/current"; fi
  nginx -t >/dev/null 2>&1 && systemctl reload nginx
}

site_body() { # $1 = folder
  cat <<EOF
    root $ROOT/current/$1;
    index index.html;
    add_header X-Content-Type-Options nosniff always;
    add_header X-Frame-Options SAMEORIGIN always;
$([ "$1" = store ] || echo '    add_header X-Robots-Tag "noindex, nofollow" always;')
    location /assets/ { expires 30d; try_files \$uri =404; }
    location ~ \.apk\$ { default_type application/vnd.android.package-archive; }
    location / { expires -1; try_files \$uri \$uri/ /index.html; }
EOF
}

write_conf() { # $1 = http | https
  echo "# änshpäth panels, written by anshpath-panels/server-deploy.sh (do not edit by hand)"
  if [ "$1" = https ]; then
    cat <<EOF
server {
    listen 80;
    server_name ${HOSTS[*]};
    location ^~ /.well-known/acme-challenge/ { root $ACME; }
    location / { return 301 https://\$host\$request_uri; }
}
EOF
  fi
  for entry in "${SITES[@]}"; do
    dir="${entry%%:*}"; names="${entry#*:}"
    echo "server {"
    if [ "$1" = https ]; then
      echo "    listen 443 ssl;"
      echo "    ssl_certificate $CERT/fullchain.pem;"
      echo "    ssl_certificate_key $CERT/privkey.pem;"
      echo "    ssl_protocols TLSv1.2 TLSv1.3;"
    else
      echo "    listen 80;"
      echo "    location ^~ /.well-known/acme-challenge/ { root $ACME; }"
    fi
    echo "    server_name $names;"
    site_body "$dir"
    echo "}"
  done
}

apply() { # $1 = http | https
  write_conf "$1" > "$CONF"
  ln -sfn "$CONF" "$LINK"
  if ! nginx -t 2>/tmp/anshpath-nginx.log; then
    tail -5 /tmp/anshpath-nginx.log; restore; stop "nginx did not accept the new config"
  fi
  systemctl reload nginx; sleep 2
  local port=80; [ "$1" = https ] && port=443
  for h in "${HOSTS[@]}"; do
    c="$(code "$1" "$h" "$port")"; say "$1://$h on this server: $c"
    [ "$c" = 200 ] || { restore; stop "$h did not answer 200"; }
  done
  local a; a="$(code https autozo.org 443)"
  [ "$a" = "$AUTOZO_BEFORE" ] || { restore; stop "autozo.org changed from $AUTOZO_BEFORE to $a"; }
  say "autozo.org after: $a"
}

ln -sfn "$NEW_RELEASE" "$ROOT/current"

if [ -f "$CERT/fullchain.pem" ]; then
  apply https
else
  apply http
  MYIP="$(curl -s -4 -m 10 https://api.ipify.org || true)"
  ready=yes
  for h in "${HOSTS[@]}"; do
    ip="$(getent ahostsv4 "$h" | awk 'NR==1{print $1}' || true)"
    if [ -z "$MYIP" ] || [ "$ip" != "$MYIP" ]; then say "DNS for $h does not point here yet"; ready=no; fi
  done
  if [ "$ready" = no ]; then
    say "HTTPS PENDING: run this again when DNS is ready"
  elif ! command -v certbot >/dev/null; then
    say "HTTPS PENDING: certbot is not installed on this server"
  else
    args=(); for h in "${HOSTS[@]}"; do args+=(-d "$h"); done
    if certbot certonly --webroot -w "$ACME" "${args[@]}" --cert-name anshpath.com \
        --non-interactive --agree-tos --register-unsafely-without-email \
        --deploy-hook 'systemctl reload nginx' 2>&1 | tail -15; then
      apply https
    else
      say "HTTPS PENDING: the certificate was not issued (see above); http stays on"
    fi
  fi
fi

# Keep the three newest releases.
ls -1dt "$ROOT"/releases/* | tail -n +4 | while read -r d; do
  [ "$d" = "$(readlink "$ROOT/current")" ] || rm -rf "$d"
done
rm -f "$BACKUP"
say "Done"
