#!/usr/bin/env bash
# Runs ON the VPS as root. Puts the änshpäth panels and their common server (API) live on anshpath.com:
#   anshpath.com, www  -> store     admin.  -> admin     partner. -> partner
#   rider.             -> rider     app.    -> app (customer APK download)
#   /api on each name  -> anshpath-api, a service of its own on 127.0.0.1:4600 with its own database
# Only touches its own things: /var/www/anshpath, /var/lib/anshpath (data), /etc/anshpath-api.env,
# its nginx files and the services anshpath-api and anshpath-domains. autozo.org is checked before
# and after; on any problem the previous state is put back. The data folder is never deleted.
# HTTPS is added once DNS for all names points here (Let's Encrypt, webroot).
# Usage: server-deploy.sh <archive.tar.gz> <release-id> [env file with the setup code]
set -euo pipefail
ARCHIVE="$1"; RELEASE="$2"; NEW_ENV="${3:-}"
ROOT=/var/www/anshpath
ACME="$ROOT/acme"
CONF=/etc/nginx/sites-available/anshpath.conf
LINK=/etc/nginx/sites-enabled/anshpath.conf
CERT=/etc/letsencrypt/live/anshpath.com
DATA=/var/lib/anshpath
ENVFILE=/etc/anshpath-api.env
UNIT=/etc/systemd/system/anshpath-api.service
STORE_BODY=/etc/nginx/anshpath-store.inc
STORE_CONF=/etc/nginx/sites-available/anshpath-stores.conf
STORE_LINK=/etc/nginx/sites-enabled/anshpath-stores.conf
PORT=4600
HOSTS=(anshpath.com www.anshpath.com admin.anshpath.com partner.anshpath.com rider.anshpath.com app.anshpath.com)
SITES=(store:"anshpath.com www.anshpath.com" admin:admin.anshpath.com partner:partner.anshpath.com rider:rider.anshpath.com app:app.anshpath.com)

say() { printf '==> %s\n' "$*"; }
stop() { printf 'STOPPED: %s\n' "$*"; exit 3; }
code() { curl -sk -o /dev/null -m 15 -w '%{http_code}' --resolve "$2:$3:127.0.0.1" "$1://$2/" || true; }

[ -d /usr/local/cpanel ] && stop "cPanel-managed server, nothing changed"
command -v nginx >/dev/null || stop "nginx is not installed, nothing changed"
[ -d /etc/nginx/sites-enabled ] || stop "no sites-enabled folder, nothing changed"
nginx -t >/dev/null 2>&1 || stop "the existing nginx config already fails its test, nothing changed"
if grep -rlE 'server_name[^;]*anshpath\.com' /etc/nginx/ 2>/dev/null | grep -vxF -e "$CONF" -e "$LINK" -e "$STORE_CONF" -e "$STORE_LINK" | grep -q .; then
  stop "another nginx file already serves anshpath.com, nothing changed"
fi

command -v systemctl >/dev/null || stop "systemd is not available, nothing changed"
if ! systemctl is-active -q anshpath-api && ss -ltnH "sport = :$PORT" | grep -q .; then
  stop "port $PORT is used by another program, nothing changed"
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
[ -s "$NEW_RELEASE/api/server.cjs" ] && [ -x "$NEW_RELEASE/api/node" ] || stop "the api is missing in the archive, live site not changed"
"$NEW_RELEASE/api/node" --version >/dev/null || stop "the bundled Node does not run on this server, live site not changed"
chmod -R a+rX "$ROOT"

# --- config ---
BACKUP="$(mktemp)"; HAD_CONF=no
if [ -f "$CONF" ]; then cp -a "$CONF" "$BACKUP"; HAD_CONF=yes; fi

restore() {
  say "Restoring the previous state"
  if [ "$HAD_CONF" = yes ]; then cp -a "$BACKUP" "$CONF"; else rm -f "$CONF" "$LINK"; fi
  if [ -n "$OLD_RELEASE" ]; then ln -sfn "$OLD_RELEASE" "$ROOT/current"; fi
  if [ -n "$OLD_RELEASE" ] && [ -s "$OLD_RELEASE/api/server.cjs" ]; then
    systemctl restart anshpath-api || true
  else
    systemctl disable --now anshpath-api >/dev/null 2>&1 || true
  fi
  nginx -t >/dev/null 2>&1 && systemctl reload nginx
}

start_api() {
  id anshpath >/dev/null 2>&1 || useradd --system --home-dir "$DATA" --shell /usr/sbin/nologin anshpath
  install -d -o anshpath -g anshpath -m 700 "$DATA"
  if [ -n "$NEW_ENV" ] && [ -s "$NEW_ENV" ]; then install -o root -g root -m 600 "$NEW_ENV" "$ENVFILE"; fi
  [ -f "$ENVFILE" ] || install -o root -g root -m 600 /dev/null "$ENVFILE"
  cat > "$UNIT" <<EOF
[Unit]
Description=anshpath API (common server of the panels)
After=network-online.target
Wants=network-online.target

[Service]
User=anshpath
Group=anshpath
WorkingDirectory=$ROOT/current/api
ExecStart=$ROOT/current/api/node server.cjs
EnvironmentFile=$ENVFILE
Environment=NODE_ENV=production PORT=$PORT ANSHPATH_DATA_DIR=$DATA ANSHPATH_PUBLIC_URL=https://anshpath.com ANSHPATH_BASE_DOMAIN=anshpath.com
UMask=0077
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
PrivateDevices=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=$DATA

[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload
  systemctl enable -q anshpath-api
  systemctl restart anshpath-api
  for _ in $(seq 1 20); do
    case "$(curl -s -m 5 "http://127.0.0.1:$PORT/api/health" || true)" in
      *'"ok":true'*) systemctl is-active -q anshpath-api && { say "API answers"; return 0; } ;;
    esac
    sleep 1
  done
  journalctl -u anshpath-api -n 20 --no-pager || true
  return 1
}

# A timer gives white label stores their address and certificate (store-domains.sh).
start_domains() {
  site_body store > "$STORE_BODY"
  install -o root -g root -m 755 "$NEW_RELEASE/store-domains.sh" /usr/local/sbin/anshpath-store-domains
  cat > /etc/systemd/system/anshpath-domains.service <<EOF
[Unit]
Description=Web addresses and certificates of white label stores

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/anshpath-store-domains
EOF
  cat > /etc/systemd/system/anshpath-domains.timer <<EOF
[Unit]
Description=Check the web addresses of white label stores every 5 minutes

[Timer]
OnBootSec=2min
OnUnitActiveSec=5min

[Install]
WantedBy=timers.target
EOF
  systemctl daemon-reload
  systemctl enable -q --now anshpath-domains.timer
  systemctl start anshpath-domains.service || say "Store addresses: see journalctl -u anshpath-domains"
}

api_body() {
  # The OTP page may open inside the other panels and stores. The API itself says which ones, so the
  # X-Frame-Options line of the site must not be added to it.
  cat <<EOF
    location = /api/otp/frame {
        proxy_pass http://127.0.0.1:$PORT;
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;
        add_header X-Robots-Tag "noindex" always;
    }
    location /api/ {
        proxy_pass http://127.0.0.1:$PORT;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 60s;
        client_max_body_size 45m;
    }
EOF
}

site_body() { # $1 = folder
  cat <<EOF
    root $ROOT/current/$1;
    index index.html;
    add_header X-Content-Type-Options nosniff always;
    add_header X-Frame-Options SAMEORIGIN always;
$([ "$1" = store ] || echo '    add_header X-Robots-Tag "noindex, nofollow" always;')
$([ "$1" = app ] || api_body)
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
  c="$(curl -sk -o /dev/null -m 15 -w '%{http_code}' --resolve "anshpath.com:$port:127.0.0.1" "$1://anshpath.com/api/health" || true)"
  say "API through nginx: $c"
  [ "$c" = 200 ] || { restore; stop "the API did not answer through nginx"; }
  local a; a="$(code https autozo.org 443)"
  [ "$a" = "$AUTOZO_BEFORE" ] || { restore; stop "autozo.org changed from $AUTOZO_BEFORE to $a"; }
  say "autozo.org after: $a"
}

ln -sfn "$NEW_RELEASE" "$ROOT/current"
start_api || { restore; stop "the API did not start"; }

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

if [ -f "$CERT/fullchain.pem" ]; then
  start_domains
  A="$(code https autozo.org 443)"
  if [ "$A" != "$AUTOZO_BEFORE" ]; then
    systemctl disable --now anshpath-domains.timer >/dev/null 2>&1 || true
    [ ! -L "$STORE_LINK" ] || unlink "$STORE_LINK"
    restore; stop "autozo.org changed from $AUTOZO_BEFORE to $A"
  fi
fi

# Keep the three newest releases.
ls -1dt "$ROOT"/releases/* | tail -n +4 | while read -r d; do
  [ "$d" = "$(readlink "$ROOT/current")" ] || rm -rf "$d"
done
rm -f "$BACKUP"
say "Done"
