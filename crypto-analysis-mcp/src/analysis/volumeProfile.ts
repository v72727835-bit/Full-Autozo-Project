import { px, round } from "../lib/http.js";
import type { Candle } from "../lib/types.js";

/**
 * Volume profile over the window: each candle's volume is spread evenly over its high-low
 * range across price bins. Returns the point of control (POC), the 70% value area and
 * high / low volume nodes.
 */
export function volumeProfile(c: Candle[], bins = 50, valueAreaPct = 0.7) {
  const hi = Math.max(...c.map((x) => x.high));
  const lo = Math.min(...c.map((x) => x.low));
  const size = (hi - lo) / bins || 1;
  const vol = new Array(bins).fill(0);
  for (const x of c) {
    const a = Math.max(0, Math.min(bins - 1, Math.floor((x.low - lo) / size)));
    const b = Math.max(0, Math.min(bins - 1, Math.floor((x.high - lo) / size)));
    const share = x.volume / (b - a + 1);
    for (let i = a; i <= b; i++) vol[i] += share;
  }
  const total = vol.reduce((s, v) => s + v, 0);
  const poc = vol.indexOf(Math.max(...vol));
  // Grow the value area outward from the POC, always taking the heavier neighbour.
  let l = poc, h = poc, acc = vol[poc];
  while (acc < total * valueAreaPct && (l > 0 || h < bins - 1)) {
    const down = l > 0 ? vol[l - 1] : -1;
    const up = h < bins - 1 ? vol[h + 1] : -1;
    if (up >= down) acc += vol[++h];
    else acc += vol[--l];
  }
  const mid = (i: number) => lo + (i + 0.5) * size;
  const avg = total / bins;
  const nodes = vol.map((v, i) => ({ price: px(mid(i)), volumePct: round((v / total) * 100, 2), i }));
  const price = c[c.length - 1].close;
  const hvn = nodes.filter((n) => vol[n.i] > avg * 1.5).sort((a, b) => b.volumePct - a.volumePct).slice(0, 5).map(({ i, ...n }) => n);
  const lvn = nodes.filter((n) => vol[n.i] < avg * 0.5 && n.i > 0 && n.i < bins - 1).sort((a, b) => Math.abs(a.price - price) - Math.abs(b.price - price)).slice(0, 5).map(({ i, ...n }) => n);
  const vah = lo + (h + 1) * size, val = lo + l * size;
  return {
    poc: px(mid(poc)),
    valueAreaHigh: px(vah),
    valueAreaLow: px(val),
    priceVsValueArea: price > vah ? "above value (buyers accepted higher prices)" : price < val ? "below value (sellers in control)" : "inside value (balanced, mean-reversion toward POC likely)",
    highVolumeNodes: hvn,
    lowVolumeNodes: lvn,
    note: "HVNs act as magnets/support-resistance; price tends to move fast through LVNs.",
  };
}
