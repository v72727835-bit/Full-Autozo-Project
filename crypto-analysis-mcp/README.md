# crypto-analysis-mcp

A **read-only** MCP server that gives Claude a professional trader's view of crypto perpetual futures:
CoinDCX (INR-M and USDT-M) cross-checked with Binance and Bybit, plus derivatives positioning,
liquidations, sentiment and news, and a full technical-analysis engine.

> **It cannot trade.** There is no code path that places, edits or cancels orders, sets TP/SL,
> changes leverage or margin, or moves funds. Private CoinDCX calls go through a hard allowlist of
> five read endpoints, and a test fails the build if any trading endpoint appears in the source.

Analysis is reported as scores, leans and if/then scenarios, never as guarantees. Not financial advice.

## Tools

| Tool | What it gives you |
| --- | --- |
| `get_market_report` | **One call, everything:** a multi-factor signal score with an estimated 24h probability, options (IV, skew, put/call, max pain), spot/perp order flow + Coinbase premium, OI and funding across 6 venues, a modelled liquidation heatmap, stablecoin liquidity, macro correlations, time-of-day stats, multi-timeframe technicals + confluence, market structure, volume profile, volatility regime, key support/resistance, if/then scenarios, how similar setups played out, funding extremes, OI vs price, upcoming US data, funding, open interest, long/short ratios, order book, liquidations, Fear & Greed, BTC dominance, crypto + US macro news, and a plain-language summary |
| `analyze_market` | Per timeframe (1m to 1w): trend score -100..+100, EMA 9/21/50/200, SMA 20/50/200, RSI, MACD, Bollinger, ATR, ADX/+DI/-DI, Stoch RSI, OBV, VWAP, volume spikes, support/resistance (clustered swing levels), pivots, Fibonacci, RSI divergences, candle patterns, weighted confluence |
| `what_changed` | **Only what's new since your last check:** price, funding and OI moves, trend/structure flips and broken levels (1h/4h/1d), unseen headlines, new Binance/Bybit announcements, new or removed CoinDCX futures, new whale transfers, US data due within 24h. Keeps a saved snapshot per symbol (and per checkpoint name) |
| `get_breaking_news` | Newest headlines first, last few hours, tagged high/medium/low impact and positive/negative tone, with minutes ago |
| `get_exchange_announcements` | Binance and Bybit listings, delistings, new futures, maintenance, launchpool/airdrops |
| `get_whale_alerts` | Large BTC transfers (default 100+ BTC) seen live on the network, with links |
| `get_social_trends` | CoinGecko trending coins and CoinGecko's daily community bullish/bearish votes (crowd mood). Reddit only with `ENABLE_REDDIT=true` (it blocks most servers) |
| `get_signal_score` | **Quick verdict:** up to 9 independent factors (technicals, order flow, funding, crowd long/short, options, Fear & Greed, dollar/S&P, stablecoins, liquidation fuel) combined into a score -100..+100, bias, estimated chance of a higher price in ~24h (anchored on similar past setups, capped 22-78%), confidence and the top reasons for/against |
| `get_options_data` | BTC/ETH options from Deribit: DVOL and its 1-year percentile, IV term structure, 30-day skew, put/call ratios, max pain and biggest strikes per major expiry, expected move, futures basis |
| `get_volume_delta` | Order flow: cumulative volume delta for Binance perp and spot (4/24 bars and the window), absorption divergences, spot-vs-perp leadership, Coinbase premium now/24h/7d |
| `get_aggregated_derivatives` | Open interest and funding across Binance, Bybit, OKX, Hyperliquid, Deribit, CoinDCX: total OI, OI-weighted funding (8h + yearly), 7-day funding, spread between venues, 4h/24h/72h OI change |
| `get_liquidation_heatmap` | Modelled liquidation clusters from OI build-up, taker flow and a 5-100x leverage mix: biggest short-liq zones above, long-liq zones below, totals within 1/3/5%, nearest major cluster |
| `get_session_stats` | Behaviour by IST hour, Asia/Europe/US session and weekday (avg return, % up, avg range) and what the next 4 hours usually look like |
| `get_onchain_flows` | BTC/ETH on-chain (Coin Metrics free tier): exchange inflow/outflow and net flow (1d/7d/30d), exchange balance change, MVRV with 4-year percentile and realized price, active addresses and transactions vs 90-day average, hashrate trend, BTC SOPR/NUPL (free data ~7 days old) |
| `get_macro_liquidity` | Dollar liquidity: Fed securities holdings (SOMA) minus Treasury cash (TGA) minus reverse repo, 4/13-week change, QT trend, dollar index and US 10Y over 4 weeks, next to the coin's move |
| `get_research_feed` | Newest posts from Arthur Hayes' essays, Glassnode Insights (Week On-chain) and Checkmate's Checkonchain newsletter |
| `get_signal_track_record` | **How good are the signals?** Every `get_signal_score` / `get_market_report` result is saved; this checks them against price N hours later: hit rate, hit rate by signal strength, calibration (said 60% up, how often was it up), Brier score vs a coin flip, latest checked calls |
| `check_level_close` | Did the last **closed** 1h (or 15m/30m/4h/1d) candle close above/below your levels, and is it a fresh break. Built for a scheduled check that pings you only on a break |
| `get_etf_flows` | Daily net flows of the US spot Bitcoin ETFs (US$ m): latest day, last 5 days, streak, biggest fund mover |
| `get_inr_premium` | CoinDCX INR price vs the global price at the market USD/INR rate, the USDT/INR premium, the part beyond USDT, and CoinDCX futures vs the global perp |
| `get_onchain_liquidity` | Stablecoin supply and its 1/7/30-day change, Bitcoin fees, mempool, hashrate trend, difficulty adjustment, large BTC transfers |
| `get_trend_signal` | **Swing trend (holds for days):** LONG while EMA 50 > EMA 200 on 4h, SHORT while below, plus a 20-day breakout check. Fixed rule, nothing fitted. Current side, since when, entry, move since the flip, and a ~2-year backtest after fees: win rate, average win vs loss, profit factor, return vs buy-and-hold, worst drawdown, last trades |
| `get_trade_plan` | Mechanical long **and** short plan from levels + ATR: entry, stop beyond structure, 2-3 targets, R:R, liquidation estimate, position size, higher-timeframe agreement, how the same stop/target did on past candles, and which side the checklist favors |
| `backtest_setup` | Finds past bars with the same setup as now and shows how often price was higher after N bars (median move, typical dip/rally); optional ATR stop/target simulation with win rate and average R |
| `get_market_structure` | HH/HL/LH/LL swings, break of structure (BOS) and change of character (CHoCH), invalidation levels, volume profile (POC, value area, HVN/LVN), volatility regime (historical vol, ATR & Bollinger-width percentiles) |
| `scan_market` | Scores and ranks up to 25 coins (default: CoinDCX's 15 most traded) with RSI, structure, volatility, funding, 24h change, divergences and setup history |
| `get_positioning_extremes` | Funding percentile / z-score vs the last ~90 days, open interest vs price over 4h/24h/72h (new longs, new shorts, short covering, long liquidation) |
| `get_liquidity_map` | Binance + Bybit + CoinDCX order books merged into USD liquidity zones within ±N%, imbalance, estimated liquidation zones |
| `get_market_context` | BTC dominance, ETH/BTC trend, 30/90-day correlation with BTC/ETH, S&P 500, Nasdaq, gold, dollar index, US 10Y, and their 5-day moves |
| `get_economic_calendar` | This week's high-impact US events (CPI, FOMC, jobs...) with forecast, previous, IST time and hours from now, and for released events the actual value and whether it beat or missed the forecast |
| `get_price` | Last/mark price, 24h range, change and volume on CoinDCX, Binance, Bybit, and the gap between them |
| `get_candles` | OHLCV for any timeframe, with automatic fallback between exchanges |
| `get_orderbook` | Depth within 0.25/0.5/1/2%, bid/ask imbalance, biggest walls |
| `get_derivatives_data` | Funding (now + 7-day avg) on 3 exchanges, open interest and 24h change, long/short ratios (all accounts and top traders), taker buy/sell flow, with a read of what it means |
| `get_liquidations` | Live long/short liquidations from Binance + Bybit websockets (5m/1h/4h/24h, largest, price clusters) + estimated liquidation zones for 10x/25x/50x/100x |
| `get_sentiment` | Fear & Greed today and history, total market cap, BTC dominance |
| `get_news` | Headlines from CoinDesk, Cointelegraph, Decrypt, Google News (crypto + US macro: Fed, CPI, jobs, tariffs) with keyword tone |
| `calculate_trade_risk` | R:R per target after fees, loss at stop, ROI on margin, estimated liquidation price, breakeven, position size from risk %, expectancy, and warnings (e.g. stop beyond liquidation) |
| `list_futures_instruments` | CoinDCX active futures pairs (INR / USDT) or one pair's trading rules |
| `get_account_balances` | CoinDCX futures wallets + spot balances *(read-only key)* |
| `get_futures_positions` | Open positions with live mark, PnL, ROE, liquidation, TP/SL, distance to liq and stop *(read-only key)* |
| `check_position_risk` | Flags positions near liquidation or stop, or with no stop *(read-only key)* |
| `get_futures_trade_history` | Recent fills and PnL/fee/funding records *(read-only key)* |
| `server_status` | What is configured, and the read-only guarantee |

Symbols can be written `BTC`, `btcusdt`, `BTC/USDT` or `B-BTC_USDT`.

## How accurate is it? (tested Dec 2026)

Tested on public CoinDCX futures candles for BTC, ETH, SOL, DOGE and XRP, out of sample, after 0.069% fee + slippage per side:

- **Scalp model (15m / 1h direction):** right about 51-53% of the time against ~50-52% for always guessing the more common side. Boosted trees, pooled coins and extra features did not change that. The moves it gets right average about 0.01%, far below the 0.138% round-trip cost, so `get_scalp_signal` says WAIT unless a test shows profit after costs. `backtest_scalp` now shows this "average move vs cost" line.
- **Swing trend (`get_trend_signal`), Sep 2024 - Dec 2026, 1x:** it beat buy-and-hold on all 5 coins both before 1 Jul 2026 and after it (the later part was not looked at while choosing the rule). Win rate is only ~30-40%, but the average win was about 3-4x the average loss. Worst drawdowns were 30-80% at 1x, so leverage is dangerous. Funding is not included. Past results only.

## Data sources (all free, public)

- CoinDCX public market data (`public.coindcx.com`, `api.coindcx.com`) and, optionally, read-only account endpoints
- Binance USDⓈ-M futures (`fapi.binance.com`) and Bybit v5 linear (`api.bybit.com`), REST + liquidation websockets
- Fear & Greed: `api.alternative.me`; market cap / dominance: CoinGecko free API
- News: RSS feeds (CoinDesk, Cointelegraph, Decrypt, Google News); if CoinDesk refuses the server, its headlines come from Google News instead
- Economic calendar: ForexFactory's free weekly JSON (`nfs.faireconomy.media`, unofficial); released actual values from TradingView's public economic-calendar feed (unofficial)
- Spot BTC ETF flows: SoSoValue API (free key in `SOSO_API_KEY`), then Farside Investors' public table, then Coin Metrics' free issuer net flows (Farside and Coin Metrics refuse the Autozo server, so the key is what makes this tool work). With the key it also reads each fund's latest settled day (IBIT, FBTC, GBTC, BTC, TBIT, BITB, HODL, BRRR, EZBC, BTCO, BTCW): 12 calls, cached for an hour
- INR premium: CoinDCX spot tickers (`BTCINR`, `USDTINR`) and Yahoo Finance `INR=X`
- Exchange announcements: Bybit's official announcements API and Binance's public website feed (unofficial)
- Whale transfers: blockchain.com's free unconfirmed-transaction websocket
- Social: CoinGecko trending and community votes (Reddit public JSON only with `ENABLE_REDDIT=true`)
- Options, DVOL and futures basis: Deribit public API; extra perps: OKX public API and Hyperliquid info API
- US spot demand: Coinbase Exchange public candles (Coinbase premium); order flow from Binance klines' taker volume
- Stablecoin supply: DefiLlama (`stablecoins.llama.fi`); Bitcoin network: `mempool.space`
- On-chain: Coin Metrics community API (exchange flows, MVRV, activity), bitcoin-data.com free tier (SOPR, NUPL, delayed ~7 days)
- Dollar liquidity: New York Fed SOMA holdings and reverse repo API, US Treasury Fiscal Data (TGA)
- Options flow and dealer gamma: Deribit public trades and option book; extra books: OKX, Coinbase, Kraken
- Research: Arthur Hayes (Medium RSS), Glassnode Insights RSS, Checkonchain newsletter RSS
- Not included: long-term-holder supply, per-exchange reserves, Coinglass, Laevitas, CryptoQuant and X posts (they need paid keys or block servers)
- Stocks, gold, dollar, yields: Yahoo Finance public chart endpoint (unofficial); ETH/BTC from Binance spot

Each request is rate-limited per API (well under published limits), cached briefly, retried on 429/5xx,
and timed out. If one source fails or is blocked in your server's country (Binance and Bybit block some
regions with HTTP 451/403), the others still answer and the failure is listed in `errors`.

## Setup

Needs Node.js 22+.

```bash
git clone https://github.com/v72727835-bit/crypto-analysis-mcp.git
cd crypto-analysis-mcp
npm ci
npm run build
cp .env.example .env
# edit .env: set MCP_SECRET (openssl rand -hex 32), and the CoinDCX read-only key if you want account tools
npm test
```

### CoinDCX read-only API key

1. CoinDCX → Settings → API Dashboard → create a key.
2. Give it **read only** permission. Do not enable trading or withdrawal. Bind it to your server IP if offered.
3. Put the key and secret in `.env` on the server (`COINDCX_API_KEY`, `COINDCX_API_SECRET`). Never paste them in chat.

## Deploy on the VPS with PM2

**One click from GitHub:** add the repository secrets `SERVER_SSH_KEY`, `SERVER_HOST`, `SERVER_KNOWN_HOSTS`
(optional `SERVER_PORT`), then run Actions > "Deploy MCP to server". It installs into its own folder
`/opt/crypto-analysis-mcp`, creates `.env` with a fresh `MCP_SECRET` the first time (never printed), runs it
under PM2 as `crypto-analysis-mcp`, and checks a live BTC price call. It touches no other app or web server config.

**By hand:**

```bash
cd /var/www   # or wherever you keep apps
git clone https://github.com/v72727835-bit/crypto-analysis-mcp.git
cd crypto-analysis-mcp
npm ci && npm run build
cp .env.example .env && nano .env      # set MCP_SECRET (+ CoinDCX read-only key)
pm2 start ecosystem.config.cjs
pm2 save
curl http://127.0.0.1:3333/health      # {"ok":true}
```

Update later: `git pull && npm ci && npm run build && pm2 restart crypto-analysis-mcp`.

The server listens on `127.0.0.1:3333` only. To reach it from Claude it needs HTTPS: add a **new**
nginx server block for a new subdomain (see `deploy/nginx-mcp.conf.example`, it does not touch other
sites), point the subdomain's DNS A record at the VPS, then run certbot for that subdomain.

## Public mode

With `PUBLIC_MODE=true` the endpoint `/mcp` needs no secret, the four CoinDCX account tools
(balances, positions, position risk, trade history) are not registered at all and any CoinDCX key in
`.env` is ignored, so no account data can be served. Each client IP gets `RATE_LIMIT_PER_MINUTE`
requests per minute (default 60). On the Autozo server it runs this way at `https://autozo.org/mcp/server`.

## Connect to Claude

**Custom connector (claude.ai / Claude app):** Settings → Connectors → Add custom connector, URL:

```
https://mcp.yourdomain.com/mcp/<MCP_SECRET>
```

The secret in the path is the password; keep the URL private. Other MCP clients can instead call
`https://mcp.yourdomain.com/mcp` with header `Authorization: Bearer <MCP_SECRET>`.

**Local (Claude Desktop / Claude Code, stdio):**

```json
{
  "mcpServers": {
    "crypto-analysis": {
      "command": "node",
      "args": ["/path/to/crypto-analysis-mcp/dist/index.js", "--stdio"],
      "env": { "COINDCX_API_KEY": "...", "COINDCX_API_SECRET": "..." }
    }
  }
}
```

## Example prompts

- "BTC ka full market report do, 15m 1h 4h 1d."
- "Main BTC long lena chahta hoon 97,500 pe, SL 96,200, TP 99,000 aur 101,000, 10x, balance 20,000 INR, risk 1%. Risk check karo."
- "Meri open positions dikhao aur batao koi liquidation ke paas to nahi."
- "Funding aur open interest kya bata rahe hain?"
- "BTC 1h ka trade plan banao, 10x, balance 20,000, risk 1%."
- "Abhi jaisa setup hai, pehle aisa setup aaya tab kya hua? Backtest karo."
- "Top coins scan karo 4h par, sabse strong aur weak kaun hai?"
- "Is hafte US ka koi bada data hai kya?"
- "Pichhli baar ke baad BTC mein kya naya hua?" (what_changed)
- "Abhi koi breaking news ya Binance listing/delisting aayi kya?"

## Development

```bash
npm run typecheck
npm test          # indicator math, levels, risk, parsers (fixtures), read-only guard, MCP + HTTP transport
npm run build
```

Tests use hand-built fixtures in each API's documented response format, so they run offline.

## Notes and limits

- The last candle from every exchange is still forming; patterns use the last closed candle.
- CoinDCX futures candles are native at 1m, 5m, 1h and 1D; 15m/30m, 2h/4h and 1w are built from those.
- Liquidation totals cover what the server has collected over the last 24h (exchanges publish no free history);
  liquidations and whale transfers are saved to `DATA_DIR/streams.json` every minute and on shutdown, so a
  restart or deploy keeps them. Binance's stream (`/market/ws/!forceOrder@arr`, the route Binance has required
  since 2026-04-23) sends at most one liquidation per symbol per second, so its totals are a floor.
- Estimated liquidation zones and the liquidation price in `calculate_trade_risk` are approximations
  (isolated margin, 0.5% maintenance by default); the exchange's own number wins.
- Lean percentages show how much the indicators agree, not the chance that price goes up.
- `what_changed` stores its snapshots in `DATA_DIR/snapshots.json` (default `./data`) on the server.
- Signals for the track record are saved in `DATA_DIR/signals.jsonl` (one line per signal, at most one per coin per 15 minutes, newest 20,000 kept). The track record starts from the first signal saved after this version is deployed, and it is checked against hourly candles (about the last 40 days).
- Whale amounts include change outputs, and the free feed has no exchange labels, so senders and receivers are unknown.
- Backtests use one window of past candles (up to 1000), no slippage, and count a stop first when stop and target sit in the same candle.
