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
echo "==> Reachability of free public data sources from this server (status, bytes, first chars; GET only)"
now_ms=$(( $(date +%s) * 1000 )); from_ms=$(( now_ms - 86400000 ))
probe() { local code; code="$(curl -s -o /tmp/probe.out -m 20 -A 'crypto-analysis-mcp/1.0' -w '%{http_code}' "$@")"; printf '%s %6s  %s | %s\n' "$code" "$(wc -c </tmp/probe.out)" "${@: -1}" "$(head -c 140 /tmp/probe.out | tr -d '\n\r')"; }
probe "https://www.deribit.com/api/v2/public/get_book_summary_by_currency?currency=BTC&kind=option"
probe "https://www.deribit.com/api/v2/public/get_volatility_index_data?currency=BTC&start_timestamp=$from_ms&end_timestamp=$now_ms&resolution=3600"
probe "https://www.okx.com/api/v5/public/open-interest?instType=SWAP&instId=BTC-USDT-SWAP"
probe "https://www.okx.com/api/v5/public/funding-rate-history?instId=BTC-USDT-SWAP&limit=5"
probe "https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=3600"
probe "https://stablecoins.llama.fi/stablecoincharts/all"
probe "https://farside.co.uk/btc/"
probe "https://farside.co.uk/bitcoin-etf-flow-all-data/"
probe "https://api.stocktwits.com/api/2/streams/symbol/BTC.X.json"
probe "https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=bitcoin&limit=5"
probe "https://www.reddit.com/r/Bitcoin/hot.rss"
probe "https://gamma-api.polymarket.com/events?tag_slug=bitcoin&closed=false&limit=3"
probe -X POST -H 'Content-Type: application/json' -d '{"type":"metaAndAssetCtxs"}' "https://api.hyperliquid.xyz/info"
probe "https://mempool.space/api/v1/fees/recommended"
probe "https://fapi.binance.com/futures/data/openInterestHist?symbol=BTCUSDT&period=1h&limit=3"
probe "https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1h&limit=2"
probe "https://api.kraken.com/0/public/Ticker?pair=XBTUSD"
probe "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd"
echo "==> Autozo site still answering (status only)"
for u in https://autozo.org/ https://www.autozo.org/ https://shop.autozo.org/ https://app-api.autozo.org/; do printf '%s %s\n' "$(curl -s -o /dev/null -m 20 -w '%{http_code}' "$u")" "$u"; done
PM2="$(command -v pm2 2>/dev/null || echo /opt/crypto-analysis-mcp/.pm2-bin/node_modules/.bin/pm2)"
echo "==> PM2 processes (name, status, restarts)"
"$PM2" jlist 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{for(const p of JSON.parse(s))console.log(p.name, p.pm2_env.status, "restarts="+p.pm2_env.restart_time)}catch(e){console.log("pm2 list unavailable")}})' 2>/dev/null || true
