/**
 * Research helper: downloads public CoinDCX futures candles and writes them gzipped to a file,
 * so the scalp model can be studied offline. Read-only, public data only.
 * Usage: node dist/cli/dumpHistory.js BTC 15m 14000 out.csv.gz
 */
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { coindcxHistory } from "../sources/history.js";
import { normalizeSymbol } from "../lib/symbols.js";
import type { Timeframe } from "../lib/types.js";

const [sym = "BTC", tf = "15m", barsS = "14000", out = `${sym}_${tf}.csv.gz`] = process.argv.slice(2);
const s = normalizeSymbol(sym);
const c = await coindcxHistory(s.coindcx, tf as Timeframe, Number(barsS));
const rows = c.map((k) => [k.time / 1000, k.open, k.high, k.low, k.close, Number(k.volume.toPrecision(4))].join(","));
writeFileSync(out, gzipSync(rows.join("\n"), { level: 9 }));
console.log(`${sym} ${tf}: ${c.length} bars -> ${out}`);
