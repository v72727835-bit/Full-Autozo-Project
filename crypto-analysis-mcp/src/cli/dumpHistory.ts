/**
 * Research helper: downloads public CoinDCX futures candles and prints them, gzipped and
 * base64-encoded, as GitHub Actions notice annotations (chunked). Read-only, public data only.
 * Usage: node dist/cli/dumpHistory.js BTC 15m 20000
 */
import { gzipSync } from "node:zlib";
import { coindcxHistory } from "../sources/history.js";
import { normalizeSymbol } from "../lib/symbols.js";
import type { Timeframe } from "../lib/types.js";

const [sym = "BTC", tf = "15m", barsS = "20000"] = process.argv.slice(2);
const s = normalizeSymbol(sym);
const c = await coindcxHistory(s.coindcx, tf as Timeframe, Number(barsS));
const rows = c.map((k) => [k.time / 1000, k.open, k.high, k.low, k.close, Number(k.volume.toPrecision(4))].join(","));
const b64 = gzipSync(rows.join("\n"), { level: 9 }).toString("base64");
const size = 60000;
const n = Math.ceil(b64.length / size);
console.log(`bars=${c.length} b64=${b64.length} chunks=${n}`);
for (let i = 0; i < n; i++) console.log(`::notice title=${sym}_${tf}_${i + 1}_of_${n}::${b64.slice(i * size, (i + 1) * size)}`);
