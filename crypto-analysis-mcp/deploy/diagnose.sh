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
