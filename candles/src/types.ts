export type Timeframe = "1h" | "4h" | "1d";
export type Regime = "trend_up" | "trend_down" | "range" | "chop" | "breakout" | "crash" | "spike";
/** Force a whole series into one market shape instead of letting regimes drift. */
export type RegimePreset = "trend" | "range" | "breakout";
export interface Candle {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  regime: Regime;
}
export interface GeneratorOptions {
  /** Same seed and options always return the same candles. */
  seed: number | string;
  bars: number;
  timeframe?: Timeframe;
  /** Timestamp (ms) or Date of the first bar. Default 2020-01-01 UTC. */
  start?: number | Date;
  initialPrice?: number;
  initialVolatility?: number;
  /**
   * Optional market shape. Leave it out for the default mixed series.
   * - `trend`: steady drift, up or down (see `bias`)
   * - `range`: price rotates sideways between soft boundaries
   * - `breakout`: a quiet range first, then a decisive break that keeps going
   */
  regime?: RegimePreset;
  /** Direction for `trend`, and for the move after a `breakout`. Default: drawn from the seed. */
  bias?: "up" | "down";
}
