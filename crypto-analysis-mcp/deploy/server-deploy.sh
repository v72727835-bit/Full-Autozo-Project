#!/usr/bin/env bash
# Installs or updates crypto-analysis-mcp on a server, in its own folder only.
#
#   bash server-deploy.sh /tmp/crypto-analysis-mcp.tar.gz
#
# What it touches: APP_DIR (default /opt/crypto-analysis-mcp) and one PM2
# process named crypto-analysis-mcp. Nothing else: no other app, no web server
# config, no system packages. If the server's Node.js is older than 22, a
# private Node 22 is downloaded into APP_DIR/.node and used only by this app.
#
# The .env in APP_DIR is created once (with a fresh MCP_SECRET) and then kept
# on every update. The secret is never printed.

set -euo pipefail

TARBALL="${1:?usage: server-deploy.sh <release.tar.gz>}"
APP_DIR="${APP_DIR:-/opt/crypto-analysis-mcp}"
APP_NAME="crypto-analysis-mcp"
NODE_MAJOR=22

say() { printf '==> %s\n' "$*"; }
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

# ---- 1. Our own folder only ------------------------------------------------
if [ -d "$APP_DIR" ] && [ -n "$(ls -A "$APP_DIR" 2>/dev/null)" ] && [ ! -f "$APP_DIR/.crypto-analysis-mcp" ]; then
  die "$APP_DIR already exists and was not made by this script. Not touching it; set APP_DIR to a new folder."
fi
mkdir -p "$APP_DIR"
touch "$APP_DIR/.crypto-analysis-mcp"
say "App folder: $APP_DIR"

# ---- 2. Node.js 22+ ----------------------------------------------------------
NODE=""
for cand in "$(command -v node 2>/dev/null || true)" /usr/local/bin/node /usr/bin/node; do
  [ -n "$cand" ] && [ -x "$cand" ] || continue
  major="$("$cand" -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
  if [ "$major" -ge "$NODE_MAJOR" ]; then NODE="$cand"; break; fi
done
if [ -z "$NODE" ]; then
  if [ ! -x "$APP_DIR/.node/bin/node" ]; then
    say "Server Node.js is older than $NODE_MAJOR; downloading a private Node $NODE_MAJOR into $APP_DIR/.node"
    case "$(uname -m)" in
      x86_64) arch=x64 ;; aarch64|arm64) arch=arm64 ;; *) die "unsupported CPU $(uname -m)" ;;
    esac
    ver="$(curl -fsSL https://nodejs.org/dist/index.json | grep -o "\"version\":\"v${NODE_MAJOR}\.[0-9.]*\"" | head -1 | cut -d'"' -f4)"
    [ -n "$ver" ] || die "could not find a Node $NODE_MAJOR release"
    tmp="$(mktemp -d)"
    curl -fsSL "https://nodejs.org/dist/$ver/node-$ver-linux-$arch.tar.xz" -o "$tmp/node.tar.xz"
    mkdir -p "$APP_DIR/.node"
    tar -xJf "$tmp/node.tar.xz" -C "$APP_DIR/.node" --strip-components=1
    rm -rf "$tmp"
  fi
  NODE="$APP_DIR/.node/bin/node"
fi
NODE_BIN_DIR="$(dirname "$NODE")"
export PATH="$NODE_BIN_DIR:$PATH"
say "Using Node $("$NODE" -v) from $NODE_BIN_DIR"

# ---- 3. Code ---------------------------------------------------------------------
STAGE="$(mktemp -d)"
tar -xzf "$TARBALL" -C "$STAGE"
# Back up the running version first (code, build and .env) so it can be restored by hand.
if [ -d "$APP_DIR/dist" ]; then
  BK="$APP_DIR/backups/code-$(date +%Y%m%d-%H%M%S)"
  mkdir -p "$BK"
  for f in dist src package.json package-lock.json .env; do [ -e "$APP_DIR/$f" ] && cp -a "$APP_DIR/$f" "$BK/"; done
  chmod 700 "$APP_DIR/backups" "$BK"
  # keep the 5 newest code backups
  ls -1dt "$APP_DIR"/backups/code-* 2>/dev/null | tail -n +6 | xargs -r rm -rf
  say "Backed up the running version to $BK"
fi
# Replace code files, keep .env, data/, .node/, .pm2-bin/ and the marker.
find "$APP_DIR" -mindepth 1 -maxdepth 1 \
  ! -name .env ! -name data ! -name .node ! -name .crypto-analysis-mcp ! -name .secret-rotated ! -name backups ! -name .pm2-bin ! -name node_modules \
  -exec rm -rf {} +
cp -a "$STAGE"/. "$APP_DIR"/
rm -rf "$STAGE"
cd "$APP_DIR"

say "Installing packages and building"
npm ci --include=dev --no-audit --no-fund --loglevel=error
npm run build --silent
npm prune --omit=dev --no-audit --no-fund --loglevel=error

# ---- 4. .env (first time only) ---------------------------------------------------
port_free() { ! (ss -ltnH 2>/dev/null || netstat -ltn 2>/dev/null) | awk '{print $4}' | grep -qE "[:.]$1\$"; }
if [ ! -f .env ]; then
  PORT=3333
  while ! port_free "$PORT"; do PORT=$((PORT + 1)); done
  SECRET="$(openssl rand -hex 32 2>/dev/null || "$NODE" -e 'console.log(require("crypto").randomBytes(32).toString("hex"))')"
  sed -e "s/^PORT=.*/PORT=$PORT/" -e "s/^MCP_SECRET=.*/MCP_SECRET=$SECRET/" -e "s/^HOST=.*/HOST=127.0.0.1/" .env.example > .env
  unset SECRET
  chmod 600 .env
  say "Created $APP_DIR/.env with a new MCP_SECRET (port $PORT). Add the CoinDCX read-only key there yourself if you want account tools."
fi
# Public mode (no secret, account tools off) when the deploy asks for it.
if [ -n "${SET_PUBLIC_MODE:-}" ]; then
  if grep -qE '^PUBLIC_MODE=' .env; then sed -i "s/^PUBLIC_MODE=.*/PUBLIC_MODE=$SET_PUBLIC_MODE/" .env
  else printf '\nPUBLIC_MODE=%s\n' "$SET_PUBLIC_MODE" >> .env; fi
  say "PUBLIC_MODE=$SET_PUBLIC_MODE"
fi
# One-time secret rotation, keyed by ROTATE_SECRET_ID so later deploys keep the same secret.
if [ -n "${ROTATE_SECRET_ID:-}" ] && [ "$(cat .secret-rotated 2>/dev/null)" != "$ROTATE_SECRET_ID" ]; then
  NEW="$(openssl rand -hex 32 2>/dev/null || "$NODE" -e 'console.log(require("crypto").randomBytes(32).toString("hex"))')"
  sed -i "s/^MCP_SECRET=.*/MCP_SECRET=$NEW/" .env
  unset NEW
  echo "$ROTATE_SECRET_ID" > .secret-rotated
  say "MCP_SECRET replaced with a new one (not printed)"
fi
PORT="$(grep -E '^PORT=' .env | cut -d= -f2)"
mkdir -p data

# ---- 5. Run it under PM2 -------------------------------------------------------
PM2="$(command -v pm2 2>/dev/null || true)"
[ -n "$PM2" ] || [ ! -x "$APP_DIR/.pm2-bin/node_modules/.bin/pm2" ] || PM2="$APP_DIR/.pm2-bin/node_modules/.bin/pm2"
if [ -z "$PM2" ]; then
  say "PM2 not installed on the server; installing it inside $APP_DIR/.pm2-bin only"
  npm install --prefix "$APP_DIR/.pm2-bin" pm2@latest --no-audit --no-fund --loglevel=error
  PM2="$APP_DIR/.pm2-bin/node_modules/.bin/pm2"
fi
if "$PM2" describe "$APP_NAME" >/dev/null 2>&1; then
  "$PM2" delete "$APP_NAME" >/dev/null
fi
"$PM2" start "$APP_DIR/dist/index.js" --name "$APP_NAME" --cwd "$APP_DIR" \
  --interpreter "$NODE" --node-args="--env-file=$APP_DIR/.env" \
  --max-memory-restart 400M --update-env >/dev/null
# Saves the current process list so it comes back after a reboot. This only
# records what is running now; it does not change any other process.
"$PM2" save >/dev/null 2>&1 || true

# ---- 6. Checks -----------------------------------------------------------------
say "Waiting for the server on 127.0.0.1:$PORT"
ok=0
for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:$PORT/health" >/dev/null 2>&1; then ok=1; break; fi
  sleep 2
done
[ "$ok" = 1 ] || { "$PM2" logs "$APP_NAME" --lines 40 --nostream || true; die "health check failed"; }
say "Health: OK"

say "Live market call (get_price BTC)"
SECRET="$(grep -E '^MCP_SECRET=' .env | cut -d= -f2)"
resp="$(curl -sS -m 40 "http://127.0.0.1:$PORT/mcp" \
  -H "Authorization: Bearer $SECRET" \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_price","arguments":{"symbol":"BTC"}}}' || true)"
unset SECRET
summary="$(printf '%s' "$resp" | "$NODE" -e '
  let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{
    try{
      const r=JSON.parse(s);
      if(!r.result||r.result.isError) throw new Error("tool error");
      const d=JSON.parse((r.result.content||[]).map(c=>c.text||"").join(""));
      const ex=Object.keys(d.prices||{});
      if(!ex.length) throw new Error("no prices: "+(d.errors||[]).join("; "));
      console.log("exchanges answered: "+ex.join(", ")+(d.errors&&d.errors.length?" | errors: "+d.errors.join("; "):""));
    }catch(e){console.error(String(e.message||e));process.exit(1);}
  });' 2>&1)" && live=1 || live=0
printf '   %s\n' "$summary"
[ "$live" = 1 ] || die "live market call failed"
say "Live call: OK"

if grep -qE '^PUBLIC_MODE=(1|true|yes|on)$' .env; then
  tools="$(curl -sS -m 20 "http://127.0.0.1:$PORT/mcp" -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
    -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' || true)"
  printf '%s' "$tools" | grep -q '"get_price"' || die "public mode: tools/list without a secret did not work"
  if printf '%s' "$tools" | grep -qE 'get_account_balances|get_futures_positions|check_position_risk|get_futures_trade_history'; then
    die "public mode: account tools are still listed"
  fi
  say "Public mode: works without a secret, account tools are off"
fi

say "Done. App: $APP_DIR  Port: $PORT  PM2 name: $APP_NAME"
say "Connector URL path: /mcp/<MCP_SECRET from $APP_DIR/.env> (needs an HTTPS subdomain in front of 127.0.0.1:$PORT)"
