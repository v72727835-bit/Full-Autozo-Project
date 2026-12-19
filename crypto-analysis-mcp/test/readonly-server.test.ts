import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createHmac } from "node:crypto";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { config } from "../src/config.js";
import { createServer } from "../src/server.js";
import { clientIp, createRateLimiter, startHttp } from "../src/http.js";
import { READ_ONLY_ENDPOINTS, coindcxPositions, isAllowedPrivateCall, setPrivateTransport, signBody } from "../src/sources/coindcx.js";

afterEach(() => {
  setPrivateTransport(null);
  config.coindcxApiKey = "";
  config.coindcxApiSecret = "";
  vi.unstubAllGlobals();
});

function srcFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? srcFiles(p) : [p];
  });
}

describe("read-only guarantee", () => {
  it("only read endpoints are allowed", () => {
    for (const [m, p] of READ_ONLY_ENDPOINTS) expect(isAllowedPrivateCall(m, p)).toBe(true);
    for (const p of [
      "/exchange/v1/derivatives/futures/orders/create",
      "/exchange/v1/derivatives/futures/orders/cancel",
      "/exchange/v1/derivatives/futures/positions/create_tpsl",
      "/exchange/v1/derivatives/futures/positions/update_leverage",
      "/exchange/v1/derivatives/futures/positions/exit",
      "/exchange/v1/derivatives/futures/wallets/transfer",
      "/exchange/v1/orders/create",
    ])
      expect(isAllowedPrivateCall("POST", p)).toBe(false);
  });
  it("no source file contains a trading endpoint", () => {
    const bad = /orders\/create|orders\/cancel|create_tpsl|update_leverage|positions\/exit|add_margin|remove_margin|wallets\/transfer|cancel_all|withdraw/i;
    const offenders = srcFiles(join(__dirname, "../src")).filter((f) => bad.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });
  it("signs requests with HMAC-SHA256 of the JSON body and parses positions", async () => {
    config.coindcxApiKey = "k";
    config.coindcxApiSecret = "s";
    let seen: { method: string; url: string; headers: Record<string, string>; body: string } | undefined;
    setPrivateTransport(async (req) => {
      seen = req;
      return { status: 200, text: JSON.stringify([{ id: "p1", pair: "B-BTC_USDT", active_pos: -0.01, avg_price: 100000, liquidation_price: 108000, leverage: 10, mark_price: 99000, margin_currency_short_name: "INR", stop_loss_trigger: 102000, take_profit_trigger: null }]) };
    });
    const ps = await coindcxPositions(["INR"]);
    expect(seen!.method).toBe("POST");
    expect(seen!.url).toBe("https://api.coindcx.com/exchange/v1/derivatives/futures/positions");
    expect(seen!.headers["X-AUTH-SIGNATURE"]).toBe(createHmac("sha256", "s").update(seen!.body).digest("hex"));
    expect(JSON.parse(seen!.body).margin_currency_short_name).toEqual(["INR"]);
    expect(ps[0]).toMatchObject({ side: "short", quantity: 0.01, stopLoss: 102000, takeProfit: null });
    expect(signBody({ a: 1 }, "x").json).toBe('{"a":1}');
  });
  it("without keys, account tools explain setup instead of failing", async () => {
    const client = await connect();
    const r = await client.callTool({ name: "get_futures_positions", arguments: {} });
    expect(JSON.parse((r.content as { text: string }[])[0].text)).toMatchObject({ configured: false });
  });
});

async function connect() {
  const server = createServer();
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(a);
  const client = new Client({ name: "test", version: "1" });
  await client.connect(b);
  return client;
}

describe("MCP server", () => {
  it("lists every tool, none of them able to trade", async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name).sort();
    expect(names).toEqual(
      [
        "analyze_market", "calculate_trade_risk", "check_position_risk", "get_account_balances", "get_candles", "get_derivatives_data",
        "get_futures_positions", "get_futures_trade_history", "get_liquidations", "get_market_report", "get_news", "get_orderbook",
        "get_price", "get_sentiment", "list_futures_instruments", "server_status",
        "get_market_structure", "backtest_setup", "get_trade_plan", "scan_market", "get_positioning_extremes", "get_liquidity_map",
        "get_market_context", "get_economic_calendar",
        "what_changed", "get_breaking_news", "get_exchange_announcements", "get_whale_alerts", "get_social_trends",
        "get_signal_score", "get_options_data", "get_volume_delta", "get_aggregated_derivatives", "get_liquidation_heatmap",
        "get_session_stats", "get_onchain_liquidity", "get_onchain_flows", "get_macro_liquidity", "get_research_feed",
        "get_signal_track_record", "check_level_close", "get_etf_flows", "get_inr_premium", "get_scalp_signal", "backtest_scalp", "get_trend_signal",
      ].sort(),
    );
    expect(names.some((n) => /order(?!book)|cancel|transfer|leverage|withdraw|tpsl|buy|sell/.test(n))).toBe(false);
    expect(tools.every((t) => t.annotations?.readOnlyHint === true)).toBe(true);
  });
  it("calculate_trade_risk through MCP", async () => {
    const client = await connect();
    const r = await client.callTool({ name: "calculate_trade_risk", arguments: { side: "long", entry: 100, stopLoss: 95, takeProfits: [110], leverage: 10 } });
    const data = JSON.parse((r.content as { text: string }[])[0].text);
    expect(data.targets[0].riskReward).toBe(2);
  });
  it("bad input returns a tool error, not a crash", async () => {
    const client = await connect();
    const r = await client.callTool({ name: "analyze_market", arguments: { symbol: "BTC", timeframes: ["3h"] } });
    expect(r.isError).toBe(true);
  });
});

describe("HTTP transport", () => {
  const secret = "test-secret-0123456789abcdef0123";
  const port = 39000 + Math.floor(Math.random() * 1000);
  const http = startHttp({ host: "127.0.0.1", port, secret, logRequests: false });
  afterAll(() => new Promise<void>((r) => http.close(() => r())));

  it("rejects requests without the secret", async () => {
    expect((await fetch(`http://127.0.0.1:${port}/mcp`, { method: "POST", body: "{}" })).status).toBe(401);
    expect((await fetch(`http://127.0.0.1:${port}/mcp/wrong`, { method: "POST", body: "{}" })).status).toBe(404);
    expect((await fetch(`http://127.0.0.1:${port}/health`)).status).toBe(200);
  });
  it("serves MCP at /mcp/<secret> and with a bearer token", async () => {
    const c1 = new Client({ name: "t", version: "1" });
    await c1.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp/${secret}`)));
    expect((await c1.listTools()).tools.length).toBe(46);
    await c1.close();
    const c2 = new Client({ name: "t", version: "1" });
    await c2.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${secret}` } } }));
    const r = await c2.callTool({ name: "server_status", arguments: {} });
    expect(JSON.parse((r.content as { text: string }[])[0].text).readOnly).toBe(true);
    await c2.close();
  });
  it("refuses to start with a weak secret", () => {
    expect(() => startHttp({ host: "127.0.0.1", port: port + 1, secret: "short" })).toThrow();
  });
});

describe("public mode", () => {
  const port = 40100 + Math.floor(Math.random() * 800);
  const http = startHttp({ host: "127.0.0.1", port, secret: "", publicMode: true, rateLimitPerMinute: 5, logRequests: false });
  afterAll(() => new Promise<void>((r) => http.close(() => r())));

  it("registers no account tools", async () => {
    const server = createServer({ publicMode: true });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    const client = new Client({ name: "test", version: "1" });
    await client.connect(b);
    const names = (await client.listTools()).tools.map((t) => t.name);
    for (const n of ["get_account_balances", "get_futures_positions", "check_position_risk", "get_futures_trade_history"]) expect(names).not.toContain(n);
    expect(names).toContain("get_price");
    const r = await client.callTool({ name: "server_status", arguments: {} });
    expect(JSON.parse((r.content as { text: string }[])[0].text)).toMatchObject({ publicMode: true, accountKeyConfigured: false });
  });
  it("serves /mcp without a secret over HTTP, account tools absent", async () => {
    const client = new Client({ name: "test", version: "1" });
    await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`)));
    const names = (await client.listTools()).tools.map((t) => t.name);
    expect(names).not.toContain("get_futures_positions");
    expect(names).toContain("calculate_trade_risk");
    await client.close();
  });
  it("rate limits per IP with 429", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 8; i++) {
      const r = await fetch(`http://127.0.0.1:${port}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", "X-Forwarded-For": "203.0.113.9" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      });
      statuses.push(r.status);
    }
    expect(statuses.slice(-1)[0]).toBe(429);
    expect(statuses[0]).toBe(200);
  });
});

describe("rate limiter and client IP", () => {
  it("allows N per minute, then resets", () => {
    let t = 0;
    const allow = createRateLimiter(2, () => t);
    expect([allow("a"), allow("a"), allow("a"), allow("b")]).toEqual([true, true, false, true]);
    t = 60_000;
    expect(allow("a")).toBe(true);
  });
  it("uses only the proxy-appended forwarded address from localhost", () => {
    const mk = (remoteAddress: string, xff?: string) => ({ socket: { remoteAddress }, headers: xff ? { "x-forwarded-for": xff } : {} }) as never;
    expect(clientIp(mk("127.0.0.1", "1.1.1.1, 9.9.9.9"))).toBe("9.9.9.9");
    expect(clientIp(mk("8.8.8.8", "1.1.1.1"))).toBe("8.8.8.8");
    expect(clientIp(mk("127.0.0.1"))).toBe("127.0.0.1");
  });
});
