import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clearCache } from "../src/lib/cache.js";
import { config } from "../src/config.js";
import { mockFetch, makeCandles } from "./helpers.js";
import { fixtureRoutes } from "./fixtures.js";
import {
  DEFAULT_COSTS, DEFAULT_RULE, auc, directionStats, fitLogit, predictLogit, runBrackets, scalpFeatures, scalpStop, simulateBracket, walkForward,
} from "../src/analysis/scalpModel.js";
import { buildModel, scalpSignal } from "../src/analysis/scalp.js";
import { atr } from "../src/analysis/indicators.js";
import { atrBracketBacktest } from "../src/analysis/backtest.js";
import { tradePlan } from "../src/analysis/plan.js";
import { AI_SYSTEM_PROMPT, aiSummary, freeModels, pickFreeModel } from "../src/analysis/aiSummary.js";
import { logSignal, readSignals, resetSignalLogCache } from "../src/lib/signalLog.js";
import { evaluateSignals } from "../src/analysis/trackRecord.js";
import { closedOnly } from "../src/sources/history.js";
import { hasEdge, setupSignals, setupsNow, testSetups } from "../src/analysis/scalpSetups.js";
import type { HistCandle } from "../src/sources/history.js";

beforeEach(() => clearCache());
afterEach(() => vi.unstubAllGlobals());

const M15 = 900_000;

/** Random-walk 15m candles (no edge exists), or with momentum when `ar` > 0 (an edge exists). */
function walk(n: number, opts: { seed?: number; ar?: number; vol?: number } = {}): HistCandle[] {
  let seed = opts.seed ?? 11;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  const out: HistCandle[] = [];
  const t0 = Math.floor(Date.now() / M15) * M15 - n * M15;
  let p = 47000, prev = 0;
  for (let i = 0; i < n; i++) {
    const r = (opts.ar ?? 0) * prev + g() * (opts.vol ?? 0.003);
    prev = r;
    const o = p, c = o * (1 + r);
    out.push({ time: t0 + i * M15, open: o, high: Math.max(o, c) * (1 + Math.abs(g()) * 0.001), low: Math.min(o, c) * (1 - Math.abs(g()) * 0.001), close: c, volume: 100 + rnd() * 50, takerBuyVolume: 60 });
    p = c;
  }
  return out;
}

describe("scalp features", () => {
  it("never look ahead: a bar's features do not change when later candles change", () => {
    const c = walk(600);
    const a = scalpFeatures(c);
    const changed = c.map((k, i) => (i > 450 ? { ...k, close: k.close * 1.05, high: k.high * 1.05 } : k));
    const b = scalpFeatures(changed);
    expect(a[450]).not.toBeNull();
    expect(b[450]).toEqual(a[450]);
    expect(a[199]).toBeNull();
  });
});

describe("logistic model and scoring", () => {
  it("learns a simple rule and scores AUC", () => {
    const X: number[][] = [], y: number[] = [];
    for (let i = 0; i < 2000; i++) { const x = Math.sin(i * 1.7); X.push([x, Math.cos(i)]); y.push(x > 0 ? 1 : 0); }
    const m = fitLogit(X, y);
    expect(predictLogit(m, [0.9, 0])).toBeGreaterThan(0.8);
    expect(predictLogit(m, [-0.9, 0])).toBeLessThan(0.2);
    expect(auc([0.1, 0.4, 0.35, 0.8], [0, 0, 1, 1])).toBeCloseTo(0.75, 5);
    expect(auc([0.5, 0.5], [1, 1])).toBeNull();
  });

  it("direction stats compare with always guessing the majority", () => {
    const d = directionStats([{ p: 0.7, y: 1 }, { p: 0.6, y: 1 }, { p: 0.4, y: 1 }, { p: 0.3, y: 0 }])!;
    expect(d.accuracyPct).toBe(75);
    expect(d.alwaysMajorityPct).toBe(75);
    expect(d.whenConfident[0]).toMatchObject({ threshold: 0.55, calls: 4, hitRatePct: 75 });
  });
});

describe("scalp bracket", () => {
  it("keeps the stop between 0.8 and 2 ATR, even when the last swing is far away", () => {
    const c = walk(400);
    const A = atr(c, 14);
    for (const i of [250, 300, 350, 399]) {
      for (const side of ["long", "short"] as const) {
        const s = scalpStop(c, i, side, A[i]!);
        expect(s.distance).toBeGreaterThanOrEqual(0.8 * A[i]! - 1e-9);
        expect(s.distance).toBeLessThanOrEqual(2 * A[i]! + 1e-9);
        expect(side === "long" ? s.stop < c[i].close : s.stop > c[i].close).toBe(true);
      }
    }
    // a crash far below: a long's stop is capped, not put at the far low
    const crash = walk(300).map((k, i) => (i === 280 ? { ...k, low: k.low * 0.8 } : k));
    const s = scalpStop(crash, 299, "long", atr(crash, 14)[299]!);
    expect(s.distance).toBeLessThanOrEqual(2 * atr(crash, 14)[299]! + 1e-9);
  });

  it("counts the stop first when stop and target are inside one candle", () => {
    const c: HistCandle[] = [
      { time: 0, open: 100, high: 100, low: 100, close: 100, volume: 1 },
      { time: 1, open: 100, high: 103, low: 97, close: 100, volume: 1 },
    ];
    expect(simulateBracket(c, 0, "long", 98, 102, 5).outcome).toBe("loss");
    expect(simulateBracket(c, 0, "short", 104, 96, 5).outcome).toBe("timeout");
  });

  it("takes fees and slippage off every trade in R", () => {
    const c = walk(400);
    const A = atr(c, 14);
    const free = runBrackets(c, A, [{ i: 300, side: "long" }], DEFAULT_RULE, { feePctPerSide: 0, slippagePctPerSide: 0 })[0];
    const paid = runBrackets(c, A, [{ i: 300, side: "long" }], DEFAULT_RULE, DEFAULT_COSTS)[0];
    expect(paid.netR).toBeCloseTo(free.netR - paid.costR, 6);
    expect(paid.costR).toBeGreaterThan(0);
  });
});

describe("walk-forward honesty", () => {
  it("finds no edge on a random walk (the live tool would say WAIT)", () => {
    const m = buildModel(walk(5000, { seed: 3 }), "15m");
    const d1 = m.wf.direction.next4Bars as { accuracyPct: number };
    expect(d1.accuracyPct).toBeGreaterThan(45);
    expect(d1.accuracyPct).toBeLessThan(55);
    expect(m.edge).toBeNull();
  }, 60_000);

  it("finds the pattern when price really has momentum", () => {
    const c = walk(5000, { seed: 5, ar: 0.35 });
    const wf = walkForward(c, { horizons: [1], minTrain: 1500, testChunk: 500, thresholds: [0.55], tradeHorizon: 1 });
    const d = wf.direction.next1Bars as { accuracyPct: number; auc: number };
    expect(d.accuracyPct).toBeGreaterThan(57);
    expect(d.auc).toBeGreaterThan(0.6);
  }, 60_000);
});

describe("trade plan on 15m (the old bug)", () => {
  it("caps the stop at 2.5 ATR and reports time-outs separately", async () => {
    mockFetch(fixtureRoutes);
    const p = await tradePlan("BTC", "15m");
    for (const side of [p.long, p.short]) {
      expect(side.stopDistanceAtr).toBeLessThanOrEqual(2.5 + 1e-6);
      expect(side.pastResults.allBars).toHaveProperty("timeoutRatePct");
      expect(side.pastResults.allBars).toHaveProperty("tStat");
    }
  }, 60_000);

  it("ATR backtest reports loss and time-out rates and nets out costs", () => {
    const r = atrBracketBacktest(makeCandles(600, { tfMs: M15 }), { side: "long", stopAtr: 1.5, targetAtr: 2, horizon: 32 });
    expect((r.winRatePct ?? 0) + (r.lossRatePct ?? 0) + (r.timeoutRatePct ?? 0)).toBeCloseTo(100, 0);
  });
});

describe("OpenRouter AI wording", () => {
  it("picks a free model and prefers the listed families", () => {
    expect(pickFreeModel([{ id: "x/paid", context_length: 99999 }, { id: "foo/bar:free", context_length: 32000 }, { id: "qwen/qwen3:free", context_length: 32000 }])).toBe("qwen/qwen3:free");
    expect(pickFreeModel([{ id: "x/paid" }])).toBeNull();
  });

  it("skips moving aliases and tool-call-only models, and prefers known chat families", () => {
    expect(freeModels([
      { id: "prime-intellect/intellect-4:free", context_length: 1e6, supported_parameters: ["max_tokens", "temperature"] },
      { id: "scaledown/toolcall-fast:free", context_length: 1e5, supported_parameters: ["tools", "tool_choice"] },
      { id: "~recursive/flint-latest:free", context_length: 2e5, supported_parameters: ["max_tokens", "temperature"] },
      { id: "google/gemma-4-31b-it:free", context_length: 2e5, supported_parameters: ["max_tokens", "temperature"] },
      { id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free", context_length: 2e5, supported_parameters: ["max_tokens", "temperature"] },
    ])).toEqual(["google/gemma-4-31b-it:free", "prime-intellect/intellect-4:free", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free"]);
  });

  it("puts plain chat models before reasoning models, which can return no text", () => {
    expect(freeModels([
      { id: "deepseek/deepseek-r1:free", context_length: 64000 },
      { id: "qwen/qwq-32b:free", context_length: 32000 },
      { id: "meta-llama/llama-3.3-70b-instruct:free", context_length: 64000 },
    ])).toEqual(["meta-llama/llama-3.3-70b-instruct:free", "deepseek/deepseek-r1:free", "qwen/qwq-32b:free"]);
  });

  it("moves to the next free model when one answers with no text", async () => {
    const old = config.openrouterApiKey;
    config.openrouterApiKey = "sk-or-test2";
    clearCache();
    const asked: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
      if (input.endsWith("/models")) return new Response(JSON.stringify({ data: [{ id: "qwen/qwen3-a:free", context_length: 32000 }, { id: "qwen/qwen3-b:free", context_length: 32000 }] }));
      const model = JSON.parse(String(init?.body)).model as string;
      asked.push(model);
      return new Response(JSON.stringify({ choices: [{ message: { content: model.endsWith("a:free") ? "" : "WAIT, SL zaroor." } }] }));
    }));
    expect(await aiSummary({ action: "WAIT" })).toEqual({ text: "WAIT, SL zaroor.", model: "qwen/qwen3-b:free" });
    expect(asked).toEqual(["qwen/qwen3-a:free", "qwen/qwen3-b:free"]);
    config.openrouterApiKey = old;
  });

  it("is skipped cleanly without a key and never asked to change the action", async () => {
    const old = config.openrouterApiKey;
    config.openrouterApiKey = "";
    expect(await aiSummary({ action: "WAIT" })).toEqual({ text: null, reason: "OPENROUTER_API_KEY is not set on the server" });
    config.openrouterApiKey = old;
    expect(AI_SYSTEM_PROMPT).toMatch(/Never change the action/);
  });

  it("sends the key only to OpenRouter and returns the model's text", async () => {
    const old = config.openrouterApiKey;
    config.openrouterApiKey = "sk-or-test";
    const seen: { url: string; auth: string | null }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
      seen.push({ url: input, auth: new Headers(init?.headers).get("authorization") });
      if (input.endsWith("/models")) return new Response(JSON.stringify({ data: [{ id: "deepseek/deepseek-chat:free", context_length: 64000 }] }));
      return new Response(JSON.stringify({ choices: [{ message: { content: "Abhi WAIT karo." } }] }));
    }));
    const r = await aiSummary({ action: "WAIT" });
    expect(r).toEqual({ text: "Abhi WAIT karo.", model: "deepseek/deepseek-chat:free" });
    expect(seen.every((s) => s.url.startsWith("https://openrouter.ai/"))).toBe(true);
    expect(seen.find((s) => s.url.endsWith("/chat/completions"))?.auth).toBe("Bearer sk-or-test");
    config.openrouterApiKey = old;
  });
});

describe("scalp track record", () => {
  it("logs scalp calls on their own gap so they never block 24h signals", async () => {
    config.dataDir = mkdtempSync(join(tmpdir(), "mcp-scalp-"));
    resetSignalLogCache();
    const base = { symbol: "BTCUSDT", price: 47000, probabilityUp24hPct: 60, bias: "x", compositeScore: 0, confidence: null };
    expect(await logSignal({ ...base, tool: "get_signal_score", time: 1e12 })).toBe(true);
    expect(await logSignal({ ...base, tool: "get_scalp_signal", horizonHours: 1, action: "LONG", time: 1e12 + 1000 })).toBe(true);
    expect(await logSignal({ ...base, tool: "get_scalp_signal", horizonHours: 1, action: "LONG", time: 1e12 + 2000 })).toBe(false);
    expect((await readSignals()).map((r) => r.tool)).toEqual(["get_signal_score", "get_scalp_signal"]);
    expect(readFileSync(join(config.dataDir, "signals.jsonl"), "utf8")).toContain('"action":"LONG"');
  });

  it("scores LONG/SHORT scalp calls by direction and ignores WAIT", () => {
    const t0 = 1_700_000_000_000;
    const candles = Array.from({ length: 30 }, (_, i) => ({ time: t0 + i * 300_000, open: 100 + i, high: 101 + i, low: 99 + i, close: 100 + i, volume: 1 }));
    const rec = (t: number, action: string) => ({ time: t0 + t * 300_000, symbol: "BTCUSDT", tool: "get_scalp_signal" as const, price: 100 + t, probabilityUp24hPct: action === "SHORT" ? 40 : 60, bias: action, compositeScore: 0, confidence: null, horizonHours: 1, action });
    const r = evaluateSignals([rec(0, "LONG"), rec(1, "SHORT"), rec(2, "WAIT")], candles, 1, t0 + 30 * 300_000);
    expect(r.actions).toMatchObject({ calls: 2, right: 1, hitRatePct: 50, waits: 1 });
  });
});

describe("history helpers", () => {
  it("drops the still-forming candle", () => {
    const now = Date.now();
    const c = [{ time: now - 2 * M15, open: 1, high: 1, low: 1, close: 1, volume: 1 }, { time: now - 1000, open: 1, high: 1, low: 1, close: 1, volume: 1 }];
    expect(closedOnly(c, "15m", now)).toHaveLength(1);
  });
});

describe("get_scalp_signal end to end (offline fixtures)", () => {
  it("returns an action, both sides' stops, live checks and its track record, and logs the call", async () => {
    config.dataDir = mkdtempSync(join(tmpdir(), "mcp-scalp-e2e-"));
    resetSignalLogCache();
    const old = config.openrouterApiKey;
    config.openrouterApiKey = "";
    mockFetch(fixtureRoutes);
    const r = await scalpSignal("BTC", { bars: 2500, leverage: 20 });
    expect(["LONG", "SHORT", "WAIT"]).toContain(r.action);
    expect(r.why.length).toBeGreaterThan(0);
    const plans = r.plan ? [r.plan] : [r.bothSides!.long, r.bothSides!.short];
    for (const p of plans) {
      expect(p.stopDistancePct).toBeGreaterThan(0);
      expect(p).toHaveProperty("estimatedLiquidationPrice");
    }
    expect(r.liveChecks.total).toBe(7);
    expect(r.trackRecord.direction1h).not.toBeNull();
    expect(r.aiSummary?.text).toBeNull();
    expect((await readSignals()).some((s) => s.tool === "get_scalp_signal" && s.horizonHours === 1)).toBe(true);
    config.openrouterApiKey = old;
  }, 60_000);
});

describe("rule-based scalp setups", () => {
  it("fires a breakout long on a high-volume close above the 24h high, using past bars only", () => {
    const c = walk(400, { seed: 9 });
    const last = c.length - 1;
    const hi = Math.max(...c.slice(last - 96, last).map((k) => k.high));
    c[last] = { ...c[last], close: hi * 1.01, high: hi * 1.011, volume: 1000 };
    expect(setupsNow(c)).toContainEqual({ setup: "breakout", side: "long" });
    const before = setupSignals(c.slice(0, 350)).breakout.map((e) => e.i);
    const after = setupSignals(c).breakout.map((e) => e.i).filter((i) => i < 350);
    expect(after).toEqual(before);
  });

  it("tests every setup with costs and only calls an edge with enough, convincing trades", () => {
    const res = testSetups(walk(3000, { seed: 4 }), 1000);
    expect(res.map((r) => r.setup)).toEqual(["trendPullback", "rangeFade", "breakout"]);
    for (const r of res) expect(r.testedEdge).toBe(hasEdge(r.all));
    const base = { trades: 50, wins: 30, losses: 20, timeouts: 0, winRatePct: 60, lossRatePct: 40, timeoutRatePct: 0, avgGrossR: 0.5, avgNetPct: 0.1, maxLosingStreak: 3, costPerTradeR: 0.2 };
    expect(hasEdge({ ...base, avgNetR: 0.3, profitFactor: 1.8, tStat: 2.1 })).toBe(true);
    expect(hasEdge({ ...base, avgNetR: 0.3, profitFactor: 1.8, tStat: 1.0 })).toBe(false);
    expect(hasEdge({ ...base, trades: 12, avgNetR: 0.9, profitFactor: 3, tStat: 2.5 })).toBe(false);
  });
});
