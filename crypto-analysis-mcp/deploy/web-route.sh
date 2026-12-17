#!/usr/bin/env bash
# Adds ONE route on autozo.org for the crypto MCP:
#   https://autozo.org/mcp/server/<MCP_SECRET>  ->  http://127.0.0.1:<PORT>/mcp/<MCP_SECRET>
#   https://autozo.org/mcp/server  (Bearer token) ->  http://127.0.0.1:<PORT>/mcp
#
# Only for plain nginx (not cPanel-managed). It writes one new snippet file and adds one
# "include" line to the HTTPS server block(s) of autozo.org, after backing the file up.
# nginx -t must pass, and the site must answer the same as before, or everything is put back.
# Nothing else is changed. Prints no secret and no server address.

set -euo pipefail
DOMAIN="${DOMAIN:-autozo.org}"
APP_DIR="${APP_DIR:-/opt/crypto-analysis-mcp}"
SNIPPET=/etc/nginx/snippets/crypto-mcp-route.conf
INCLUDE_LINE="include $SNIPPET;"
BACKUP_DIR="$APP_DIR/backups/nginx-$(date +%Y%m%d-%H%M%S)"

say() { printf '==> %s\n' "$*"; }
stop() { printf 'STOPPED (nothing changed): %s\n' "$*"; exit 3; }

[ -f "$APP_DIR/.env" ] || stop "MCP is not installed in $APP_DIR"
PORT="$(grep -E '^PORT=' "$APP_DIR/.env" | cut -d= -f2)"
[ -n "$PORT" ] || stop "no PORT in $APP_DIR/.env"
curl -fsS "http://127.0.0.1:$PORT/health" >/dev/null || stop "MCP is not answering on its port"

[ -d /usr/local/cpanel ] && stop "this server is cPanel-managed; its web server config is generated, so a manual route would be overwritten"
command -v nginx >/dev/null || stop "nginx is not installed; web server here: $(ss -ltnpH 2>/dev/null | grep -E ':443 ' | grep -oE 'users:\(\("[^"]+' | cut -d'"' -f2 | sort -u | tr '\n' ' ')"
ss -ltnpH 2>/dev/null | grep -E ':443 ' | grep -q nginx || stop "port 443 is not served by nginx here"
command -v python3 >/dev/null || stop "python3 is missing"

# Find the HTTPS server blocks for the domain (exact server_name match).
FILES="$(nginx -T 2>/dev/null | python3 -c '
import re,sys
dom=sys.argv[1]
text=sys.stdin.read()
parts=re.split(r"^# configuration file (.+?):\s*$", text, flags=re.M)
hits=set()
for i in range(1,len(parts),2):
    path,body=parts[i],parts[i+1]
    # walk server { } blocks
    for m in re.finditer(r"\bserver\s*\{", body):
        depth=0;j=m.end()-1
        for k in range(j,len(body)):
            if body[k]=="{": depth+=1
            elif body[k]=="}":
                depth-=1
                if depth==0: blk=body[j:k+1]; break
        else: continue
        names=re.findall(r"\bserver_name\s+([^;]+);", blk)
        tokens=" ".join(names).split()
        if dom in tokens and re.search(r"\blisten\s+[^;]*\b443\b", blk):
            hits.add(path)
print("\n".join(sorted(hits)))
' "$DOMAIN")"
if [ -z "$FILES" ]; then
  say "Diagnostics (read-only):"
  dip="$(getent ahostsv4 "$DOMAIN" | awk '{print $1}' | sort -u | head -3 | tr '\n' ' ')"
  here=no; for ip in $dip; do ip -4 addr | grep -qw "$ip" && here=yes; done
  echo "   $DOMAIN DNS points to an address on this server: $here"
  echo "   listening on 80/443: $(ss -ltnpH 2>/dev/null | grep -E ':(80|443) ' | grep -oE 'users:\(\("[^"]+' | cut -d'"' -f2 | sort -u | tr '\n' ' ')"
  echo "   nginx server_name lines mentioning autozo:"
  nginx -T 2>/dev/null | awk '/^# configuration file /{f=$4} /server_name/ && /autozo/ {gsub(/^[ \t]+/,""); print "     " f " " $0}' | sort -u | head -20
  echo "   listen lines in those files:"
  for f in $(nginx -T 2>/dev/null | awk '/^# configuration file /{f=$4} /server_name/ && /autozo/ {print f}' | tr -d ':' | sort -u); do
    echo "     $f: $(grep -E '^\s*listen' "$f" | sed 's/^\s*//' | sort -u | tr '\n' ' ')"
  done
  curl -sk -o /dev/null -w '   local https://'"$DOMAIN"'/ via nginx: %{http_code}\n' --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/" || true
  curl -s -o /dev/null -w '   local http://'"$DOMAIN"'/ via nginx: %{http_code} -> %{redirect_url}\n' --resolve "$DOMAIN:80:127.0.0.1" "http://$DOMAIN/" || true
  stop "no nginx HTTPS server block with server_name $DOMAIN found; see diagnostics"
fi
say "nginx HTTPS block(s) for $DOMAIN found in $(echo "$FILES" | wc -l) file(s)"

# Refuse if something already uses /mcp on this domain (other than our own include).
for f in $FILES; do
  if grep -qE 'location[^{]*/mcp' "$f"; then stop "$DOMAIN already has a /mcp location; not overriding it"; fi
done

code_of() { curl -sk -o /dev/null -m 15 -w '%{http_code}' --resolve "$1:443:127.0.0.1" "https://$1$2" || echo 000; }
BEFORE_ROOT="$(code_of "$DOMAIN" /)"
say "before: https://$DOMAIN/ -> $BEFORE_ROOT"

# Snippet (new file, ours only)
mkdir -p "$(dirname "$SNIPPET")" "$BACKUP_DIR"
[ -f "$SNIPPET" ] && cp -a "$SNIPPET" "$BACKUP_DIR/"
cat > "$SNIPPET" <<EOF
# crypto-analysis-mcp route, added by $APP_DIR/deploy/web-route.sh
location = /mcp/server {
    proxy_pass http://127.0.0.1:$PORT/mcp;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
    proxy_buffering off;
    proxy_read_timeout 120s;
}
# OAuth discovery: this MCP needs no login, so answer these with a plain JSON 404.
location = /.well-known/oauth-protected-resource/mcp/server { default_type application/json; return 404 '{"error":"not_found"}'; }
location = /.well-known/oauth-protected-resource { default_type application/json; return 404 '{"error":"not_found"}'; }
location = /.well-known/oauth-authorization-server { default_type application/json; return 404 '{"error":"not_found"}'; }
location = /.well-known/oauth-authorization-server/mcp/server { default_type application/json; return 404 '{"error":"not_found"}'; }
location ^~ /mcp/server/ {
    proxy_pass http://127.0.0.1:$PORT/mcp/;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
    proxy_buffering off;
    proxy_read_timeout 120s;
}
EOF

restore() {
  say "Restoring the previous nginx config"
  for f in $FILES; do b="$BACKUP_DIR/$(echo "$f" | tr '/' '_')"; [ -f "$b" ] && cp -a "$b" "$f"; done
  if [ -f "$BACKUP_DIR/$(basename "$SNIPPET")" ]; then cp -a "$BACKUP_DIR/$(basename "$SNIPPET")" "$SNIPPET"; else rm -f "$SNIPPET"; fi
  nginx -t >/dev/null 2>&1 && systemctl reload nginx
}

for f in $FILES; do
  cp -a "$f" "$BACKUP_DIR/$(echo "$f" | tr '/' '_')"
  grep -qF "$INCLUDE_LINE" "$f" && continue
  python3 - "$f" "$DOMAIN" "$INCLUDE_LINE" <<'PY' || { restore; stop "could not add the include line, so nothing was kept"; }
import re,sys
path,dom,line=sys.argv[1],sys.argv[2],sys.argv[3]
s=open(path).read()
out=[];pos=0;changed=0
for m in re.finditer(r"\bserver\s*\{", s):
    if m.start()<pos: continue
    depth=0;j=m.end()-1;end=None
    for k in range(j,len(s)):
        if s[k]=="{": depth+=1
        elif s[k]=="}":
            depth-=1
            if depth==0: end=k; break
    if end is None: continue
    blk=s[j:end+1]
    names=" ".join(re.findall(r"\bserver_name\s+([^;]+);", blk)).split()
    if dom in names and re.search(r"\blisten\s+[^;]*\b443\b", blk):
        sm=re.search(r"\bserver_name\s+[^;]+;", blk)
        ins=j+sm.end()
        out.append(s[pos:ins]); out.append(f" {line}"); pos=ins; changed+=1
out.append(s[pos:])
if changed==0: sys.exit("no block changed")
open(path,"w").write("".join(out))
PY
done

if ! nginx -t >/dev/null 2>&1; then
  restore; stop "nginx -t failed with the new route, so it was taken back out"
fi
systemctl reload nginx
sleep 2

AFTER_ROOT="$(code_of "$DOMAIN" /)"
say "after:  https://$DOMAIN/ -> $AFTER_ROOT"
if [ "$AFTER_ROOT" != "$BEFORE_ROOT" ]; then
  restore; stop "the site answered differently after the change ($BEFORE_ROOT -> $AFTER_ROOT), so it was taken back out"
fi

# Route test through nginx, with the real secret (never printed).
SECRET="$(grep -E '^MCP_SECRET=' "$APP_DIR/.env" | cut -d= -f2)"
resp="$(curl -sk -m 40 --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/mcp/server/$SECRET" \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_price","arguments":{"symbol":"BTC"}}}' || true)"
unset SECRET
if printf '%s' "$resp" | grep -q '"result"'; then
  say "Route test through https://$DOMAIN/mcp/server/<secret>: OK"
else
  restore; stop "the MCP did not answer through the new route, so it was taken back out"
fi
say "Done. Backup of the old config: $BACKUP_DIR"
