#!/usr/bin/env bash
# Read-only: shows the recent requests nginx got for the MCP route and OAuth discovery paths
# (time, method, path, status, user agent; no client IPs), and the MCP's own recent log lines.
set -uo pipefail
echo "==> nginx requests for /mcp and /.well-known (newest last)"
for f in /var/log/nginx/access.log /var/log/nginx/*access*.log; do [ -f "$f" ] && echo "$f"; done | sort -u | while read -r f; do
  grep -hE '"[A-Z]+ /(mcp|\.well-known|register|authorize|token)' "$f" 2>/dev/null
done | sed -E 's#(/mcp/server/)[^ "?]+#\1<hidden>#g' | awk -F'"' '{split($1,a," "); split($2,r," "); split($3,s," "); print a[4], r[1], r[2], s[1], "\"" $6 "\""}' | tail -40
echo "==> MCP log (last 30 lines)"
PM2="$(command -v pm2 2>/dev/null || echo /opt/crypto-analysis-mcp/.pm2-bin/node_modules/.bin/pm2)"
"$PM2" logs crypto-analysis-mcp --lines 40 --nostream --raw 2>&1 | sed -E 's#(/mcp/)[0-9a-f]{24,}#\1<hidden>#g' | tail -45
echo "==> Autozo site still answering (status only)"
for u in https://autozo.org/ https://www.autozo.org/ https://shop.autozo.org/ https://app-api.autozo.org/; do printf '%s %s\n' "$(curl -s -o /dev/null -m 20 -w '%{http_code}' "$u")" "$u"; done
PM2="$(command -v pm2 2>/dev/null || echo /opt/crypto-analysis-mcp/.pm2-bin/node_modules/.bin/pm2)"
echo "==> PM2 processes (name, status, restarts)"
"$PM2" jlist 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{for(const p of JSON.parse(s))console.log(p.name, p.pm2_env.status, "restarts="+p.pm2_env.restart_time)}catch(e){console.log("pm2 list unavailable")}})' 2>/dev/null || true
echo "==> shop / api subdomains: DNS and nginx (read-only)"
for h in autozo.org shop.autozo.org api.autozo.org app-api.autozo.org; do printf '%-22s dns=%s\n' "$h" "$(getent ahostsv4 "$h" | awk 'NR==1{print $1}')"; done
printf 'server public IP: %s\n' "$(curl -s -m 10 https://api.ipify.org || echo ?)"
grep -rn "server_name" /etc/nginx/sites-enabled/ 2>/dev/null | grep -E "shop|api\.autozo|app-api" | sed -E 's/ssl_certificate[^;]*;//g' | cut -c1-220
NB="$(ls -1d /opt/crypto-analysis-mcp/backups/nginx-* 2>/dev/null | head -1)"
if [ -n "$NB" ]; then
  echo "Diff of autozo nginx config now vs the backup taken before the MCP route was added ($NB):"
  for f in "$NB"/*; do b="$(basename "$f")"; t="/etc/nginx/sites-enabled/$b"; [ -f "$t" ] || t="/etc/nginx/sites-available/$b"; [ -f "$t" ] && diff <(tr ';' '\n' < "$f") <(tr ';' '\n' < "$t") | grep -E '^[<>]' | head -10 || echo "  ($b not found)"; done
fi
echo "==> Treasury / NY Fed reachability from Node and curl (read-only)"
TGA_URL='https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/dts/operating_cash_balance?fields=record_date%2Caccount_type%2Copen_today_bal%2Cclose_today_bal&filter=record_date%3Agte%3A2026-11-01&sort=record_date&page%5Bsize%5D=1000'
RRP_URL='https://markets.newyorkfed.org/api/rp/reverserepo/propositions/search.json?startDate=2026-11-01&endDate=2026-12-15'
RRP2_URL='https://markets.newyorkfed.org/api/rp/reverserepo/all/results/lastTwoWeeks.json'
for u in "$TGA_URL" "$RRP_URL" "$RRP2_URL"; do
  printf 'curl %s  %s\n' "$(curl -s -o /tmp/d.out -m 25 -A 'crypto-analysis-mcp/1.0' -w '%{http_code} %{time_total}s' "$u")" "$(head -c 160 /tmp/d.out | tr -d '\n')"
  /usr/local/bin/node -e 'const u=process.argv[1];const t=Date.now();fetch(u,{headers:{"User-Agent":"crypto-analysis-mcp/1.0",Accept:"application/json, text/xml, */*"},signal:AbortSignal.timeout(25000)}).then(async r=>console.log("node",r.status,(Date.now()-t)+"ms",(await r.text()).slice(0,120).replace(/\n/g," "))).catch(e=>console.log("node error",(Date.now()-t)+"ms",e.message,e.cause&&(e.cause.code||e.cause.message)))' "$u"
done
getent ahosts api.fiscaldata.treasury.gov | awk '{print $1}' | sort -u | head -4
