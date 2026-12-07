import type { Candle, GeneratorOptions, Regime, Timeframe } from "./types.ts";

const intervals: Record<Timeframe, number> = { "1h": 3_600_000, "4h": 14_400_000, "1d": 86_400_000 };

/** Small deterministic PRNG (mulberry32); every random draw is local to this generator. */
export function createRandom(seed: number | string): () => number {
  let state = typeof seed === "number" ? seed >>> 0 : hash(seed);
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) h = Math.imul(h ^ input.charCodeAt(i), 16777619);
  return h >>> 0;
}

function normal(random: () => number): number {
  const u = Math.max(random(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random());
}

// Student-t(5) innovations, variance-normalized. The sqrt chi-square term
// creates more extreme returns than a Gaussian without unbounded single bars.
function fatTail(random: () => number): number {
  const z = normal(random);
  let chi2 = 0;
  for (let i = 0; i < 5; i++) chi2 += normal(random) ** 2;
  return z / Math.sqrt(Math.max(chi2 / 5, 0.08)) * Math.sqrt(3 / 5);
}

function selectRegime(random: () => number, previous: Regime): Regime {
  if (random() < 0.77 && ["trend_up", "trend_down", "range", "chop"].includes(previous)) return previous;
  const p = random();
  if (p < 0.24) return "trend_up";
  if (p < 0.48) return "trend_down";
  if (p < 0.68) return "range";
  if (p < 0.84) return "chop";
  if (p < 0.91) return "breakout";
  if (p < 0.96) return "crash";
  return "spike";
}

function forcedRegime(preset: NonNullable<GeneratorOptions["regime"]>, sign: number, index: number, breakoutAt: number): Regime {
  if (preset === "range") return "range";
  if (preset === "trend") return sign > 0 ? "trend_up" : "trend_down";
  if (index < breakoutAt) return "range";
  if (index === breakoutAt) return "breakout";
  return sign > 0 ? "trend_up" : "trend_down";
}

export function generateCandles(options: GeneratorOptions): Candle[] {
  const { bars, seed } = options;
  if (!Number.isInteger(bars) || bars < 1) throw new RangeError("bars must be a positive integer");
  if (options.regime !== undefined && !["trend", "range", "breakout"].includes(options.regime)) throw new RangeError("regime must be trend, range or breakout");
  const timeframe = options.timeframe ?? "1d";
  const random = createRandom(seed);
  const interval = intervals[timeframe];
  const start = options.start instanceof Date ? options.start.getTime() : options.start ?? Date.UTC(2020, 0, 1);
  let close = options.initialPrice ?? 100;
  let variance = (options.initialVolatility ?? 0.012) ** 2;
  let regime: Regime = "range";
  let trend = 0;
  const result: Candle[] = [];
  // Presets draw one extra number up front; the default (no preset) stream is untouched.
  const forcedSign = options.regime ? (options.bias ? (options.bias === "up" ? 1 : -1) : random() < 0.5 ? -1 : 1) : 1;
  const breakoutAt = Math.max(1, Math.floor(bars * 0.6));

  for (let i = 0; i < bars; i++) {
    regime = options.regime ? forcedRegime(options.regime, forcedSign, i, breakoutAt) : selectRegime(random, regime);
    const baseVol = regime === "crash" || regime === "spike" ? 0.055 : regime === "chop" ? 0.018 : 0.012;
    variance = 0.000003 + 0.12 * variance + 0.82 * baseVol ** 2 * fatTail(random) ** 2;
    const sigma = Math.min(Math.sqrt(variance), 0.12);
    if (regime === "trend_up") trend = Math.min(0.002, trend + 0.00035);
    else if (regime === "trend_down") trend = Math.max(-0.002, trend - 0.00035);
    else if (regime === "range" || regime === "chop") trend *= 0.45;
    else if (regime === "breakout") trend = (options.regime ? forcedSign : random() < 0.5 ? -1 : 1) * 0.003;
    else trend = 0;

    const gapChance = timeframe === "1d" ? 0.09 : 0.018;
    const gap = random() < gapChance ? fatTail(random) * sigma * (timeframe === "1d" ? 1.6 : 0.7) : 0;
    const open = close * Math.exp(gap);
    let shock = fatTail(random) * sigma + trend;
    if (regime === "crash") shock -= 0.045 + random() * 0.045;
    if (regime === "spike") shock += (random() < 0.5 ? -1 : 1) * (0.045 + random() * 0.045);
    if (regime === "chop") shock += (random() < 0.5 ? -1 : 1) * sigma * 0.35;
    const nextClose = Math.max(0.01, open * Math.exp(shock));
    const wickScale = sigma * (0.45 + random() * 0.9);
    const high = Math.max(open, nextClose) * Math.exp(Math.abs(fatTail(random)) * wickScale * (0.3 + random()));
    const low = Math.min(open, nextClose) * Math.exp(-Math.abs(fatTail(random)) * wickScale * (0.3 + random()));
    const breakoutBoost = regime === "breakout" || regime === "crash" || regime === "spike" ? 2.6 : 1;
    const volume = Math.max(1, Math.round((700_000 + random() * 600_000) * (1 + sigma * 34) * breakoutBoost));
    result.push({ timestamp: start + i * interval, open, high, low, close: nextClose, volume, regime });
    close = nextClose;
  }
  return result;
}

export { intervals as TIMEFRAME_INTERVAL_MS };
