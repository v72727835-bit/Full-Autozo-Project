export interface Candle {
  /** Open time, ms since epoch (UTC). */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type Exchange = "coindcx" | "binance" | "bybit";

export const TIMEFRAMES = ["1m", "5m", "15m", "30m", "1h", "2h", "4h", "1d", "1w"] as const;
export type Timeframe = (typeof TIMEFRAMES)[number];

export const TF_MS: Record<Timeframe, number> = {
  "1m": 60_000,
  "5m": 300_000,
  "15m": 900_000,
  "30m": 1_800_000,
  "1h": 3_600_000,
  "2h": 7_200_000,
  "4h": 14_400_000,
  "1d": 86_400_000,
  "1w": 604_800_000,
};

export interface SymbolInfo {
  base: string;
  quote: string;
  /** e.g. BTCUSDT (Binance / Bybit linear) */
  linear: string;
  /** e.g. B-BTC_USDT (CoinDCX futures) */
  coindcx: string;
}
