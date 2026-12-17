import { px, round } from "../lib/http.js";

export type Book = { bids: [number, number][]; asks: [number, number][] };

/** Depth, imbalance and the largest resting orders ("walls") near the mid price. */
export function analyzeOrderbook(book: Book) {
  const bids = [...book.bids].sort((a, b) => b[0] - a[0]);
  const asks = [...book.asks].sort((a, b) => a[0] - b[0]);
  if (!bids.length || !asks.length) throw new Error("order book is empty");
  const bestBid = bids[0][0], bestAsk = asks[0][0];
  const mid = (bestBid + bestAsk) / 2;
  // How far from mid the returned book reaches; bands wider than this are only partly seen.
  const reachPct = Math.min((mid - bids[bids.length - 1][0]) / mid, (asks[asks.length - 1][0] - mid) / mid) * 100;
  const bands = [0.25, 0.5, 1, 2].map((pct) => {
    const lo = mid * (1 - pct / 100), hi = mid * (1 + pct / 100);
    const bidQty = bids.filter((b) => b[0] >= lo).reduce((s, b) => s + b[1], 0);
    const askQty = asks.filter((a) => a[0] <= hi).reduce((s, a) => s + a[1], 0);
    return {
      withinPct: pct,
      bidQty: round(bidQty, 4),
      askQty: round(askQty, 4),
      bidUsd: Math.round(bidQty * mid),
      askUsd: Math.round(askQty * mid),
      imbalance: bidQty + askQty === 0 ? 0 : round((bidQty - askQty) / (bidQty + askQty), 3),
      complete: pct <= reachPct,
    };
  });
  const walls = (side: [number, number][]) =>
    [...side].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([p, q]) => ({ price: px(p), qty: round(q, 4), usd: Math.round(p * q), distancePct: round(((p - mid) / mid) * 100, 3) }));
  const b1 = bands.find((b) => b.withinPct === 1)!;
  return {
    bestBid: px(bestBid),
    bestAsk: px(bestAsk),
    mid: px(mid),
    spreadPct: round(((bestAsk - bestBid) / mid) * 100, 4),
    bookReachPct: round(reachPct, 3),
    depth: bands,
    bidWalls: walls(bids),
    askWalls: walls(asks),
    read: b1.imbalance > 0.2 ? "more resting bids than asks within 1% (buy-side support)" : b1.imbalance < -0.2 ? "more resting asks than bids within 1% (sell-side pressure)" : "book roughly balanced within 1%",
    note: `${reachPct < 2 ? `This exchange's public book only reaches about ${round(reachPct, 2)}% from price, so bands marked complete: false show only part of the real depth. ` : ""}Order books change in seconds and large orders can be pulled (spoofing); treat walls as hints, not guarantees.`,
  };
}
