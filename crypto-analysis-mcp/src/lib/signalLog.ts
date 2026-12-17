import { appendFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { config } from "../config.js";

/**
 * Log of every signal the server has given (get_signal_score / get_market_report), so the
 * track-record tool can later check them against what price actually did. One JSON line per
 * signal in DATA_DIR/signals.jsonl. Only this server writes the file; nothing is traded.
 */
export interface SignalRecord {
  time: number;
  symbol: string;
  tool: "get_signal_score" | "get_market_report";
  price: number;
  probabilityUp24hPct: number;
  bias: string;
  compositeScore: number;
  confidence: string | null;
}

/** A second call for the same coin within this window is not logged again (it would double-count). */
export const MIN_GAP_MS = 15 * 60_000;
const MAX_LINES = 20_000;

function file() {
  return join(config.dataDir, "signals.jsonl");
}

export async function readSignals(): Promise<SignalRecord[]> {
  let text: string;
  try {
    text = await readFile(file(), "utf8");
  } catch {
    return [];
  }
  const out: SignalRecord[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try {
      const r = JSON.parse(line) as SignalRecord;
      if (Number.isFinite(r.time) && Number.isFinite(r.price) && Number.isFinite(r.probabilityUp24hPct)) out.push(r);
    } catch {
      /* skip a damaged line */
    }
  }
  return out;
}

let lastBySymbol: Map<string, number> | null = null;
let writing: Promise<unknown> = Promise.resolve();

/** Saves one signal. Returns false when skipped (bad numbers, or same coin logged moments ago). */
export async function logSignal(rec: Omit<SignalRecord, "time"> & { time?: number }): Promise<boolean> {
  const r: SignalRecord = { ...rec, time: rec.time ?? Date.now() };
  if (!(r.price > 0) || !Number.isFinite(r.probabilityUp24hPct)) return false;
  const run = async () => {
    if (!lastBySymbol) {
      lastBySymbol = new Map();
      for (const s of await readSignals()) lastBySymbol.set(s.symbol, Math.max(lastBySymbol.get(s.symbol) ?? 0, s.time));
    }
    const last = lastBySymbol.get(r.symbol);
    if (last !== undefined && Math.abs(r.time - last) < MIN_GAP_MS) return false;
    await mkdir(config.dataDir, { recursive: true });
    await appendFile(file(), JSON.stringify(r) + "\n");
    lastBySymbol.set(r.symbol, r.time);
    if (Math.random() < 0.02) await trim();
    return true;
  };
  const p = writing.then(run, run);
  writing = p.catch(() => undefined);
  return p;
}

async function trim() {
  const all = await readSignals();
  if (all.length <= MAX_LINES) return;
  const tmp = `${file()}.${process.pid}.tmp`;
  await writeFile(tmp, all.slice(-MAX_LINES).map((x) => JSON.stringify(x)).join("\n") + "\n");
  await rename(tmp, file());
}

/** For tests: forget the in-memory "last logged" times. */
export function resetSignalLogCache() {
  lastBySymbol = null;
}
