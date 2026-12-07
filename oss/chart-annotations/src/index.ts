/**
 * Pure geometry and model for chart overlays: risk-reward box, support/resistance zone, stop-loss / take-profit bracket.
 * No DOM, no canvas, no chart library, no dependencies. You give it prices (and optionally a price-to-pixel function);
 * it gives back levels, zones and rectangles. Any chart can draw them; the README shows a lightweight-charts primitive.
 *
 * Every function returns `null` for input that cannot describe the shape (non-finite or non-positive prices,
 * stop on the wrong side of entry, and so on). It never throws.
 * Education only. Not financial advice.
 */

export type Direction = "long" | "short";

const isPrice = (v: number): boolean => Number.isFinite(v) && v > 0;
const isDirection = (d: unknown): d is Direction => d === "long" || d === "short";

export type PriceRange = { /** Lower price. */ low: number; /** Higher price. */ high: number };

export type RiskRewardBox = {
  direction: Direction;
  entry: number;
  stop: number;
  target: number;
  /** Price distance entry to stop. */
  risk: number;
  /** Price distance entry to target. */
  reward: number;
  /** reward / risk. */
  ratio: number;
  /** Price range of the losing half (entry to stop). */
  riskZone: PriceRange;
  /** Price range of the winning half (entry to target). */
  rewardZone: PriceRange;
  /** The whole box, stop to target. */
  bounds: PriceRange;
};

/** Model for the classic long/short position box. Null unless stop is on the loss side and target on the win side. */
export function riskRewardBox(input: { direction: Direction; entry: number; stop: number; target: number }): RiskRewardBox | null {
  const { direction, entry, stop, target } = input;
  if (!isDirection(direction) || !isPrice(entry) || !isPrice(stop) || !isPrice(target)) return null;
  const long = direction === "long";
  if (long ? !(stop < entry && target > entry) : !(stop > entry && target < entry)) return null;
  const risk = Math.abs(entry - stop);
  const reward = Math.abs(target - entry);
  const range = (a: number, b: number): PriceRange => ({ low: Math.min(a, b), high: Math.max(a, b) });
  return {
    direction,
    entry,
    stop,
    target,
    risk,
    reward,
    ratio: reward / risk,
    riskZone: range(entry, stop),
    rewardZone: range(entry, target),
    bounds: range(stop, target),
  };
}

/** Target price for a wanted reward-to-risk ratio. Null on bad input or a stop on the wrong side. */
export function targetForRatio(input: { direction: Direction; entry: number; stop: number; ratio: number }): number | null {
  const { direction, entry, stop, ratio } = input;
  if (!isDirection(direction) || !isPrice(entry) || !isPrice(stop) || !Number.isFinite(ratio) || ratio <= 0) return null;
  if (direction === "long" ? stop >= entry : stop <= entry) return null;
  const target = direction === "long" ? entry + Math.abs(entry - stop) * ratio : entry - Math.abs(entry - stop) * ratio;
  return isPrice(target) ? target : null;
}

export type ZoneKind = "support" | "resistance";

export type SrZone = PriceRange & { kind: ZoneKind; mid: number; thickness: number };

/** Zone from explicit edges. `kind` is only a label for styling; the maths does not depend on it. */
export function srZone(kind: ZoneKind, a: number, b: number): SrZone | null {
  if ((kind !== "support" && kind !== "resistance") || !isPrice(a) || !isPrice(b)) return null;
  const low = Math.min(a, b);
  const high = Math.max(a, b);
  return { kind, low, high, mid: (low + high) / 2, thickness: high - low };
}

/**
 * Zone around a level: the level plus/minus `halfWidth`. A level is rarely one exact price, so zones read better than lines.
 * Null when the lower edge would reach 0.
 */
export function srZoneAround(kind: ZoneKind, level: number, halfWidth: number): SrZone | null {
  if (!isPrice(level) || !Number.isFinite(halfWidth) || halfWidth < 0 || level - halfWidth <= 0) return null;
  return srZone(kind, level - halfWidth, level + halfWidth);
}

/**
 * Cluster touch prices into zones. Prices within `tolerance` of the running cluster edge join it.
 * Clusters with fewer than `minTouches` prices are dropped. Zones come back low to high.
 * Which clusters are support and which are resistance depends on where price is now, so pass `lastPrice` to label them.
 */
export function zonesFromTouches(touches: readonly number[], tolerance: number, minTouches = 2, lastPrice?: number): SrZone[] {
  if (!Number.isFinite(tolerance) || tolerance < 0) return [];
  const sorted = touches.filter(isPrice).slice().sort((a, b) => a - b);
  const clusters: number[][] = [];
  for (const p of sorted) {
    const current = clusters[clusters.length - 1];
    if (current && p - current[current.length - 1]! <= tolerance) current.push(p);
    else clusters.push([p]);
  }
  const zones: SrZone[] = [];
  for (const c of clusters) {
    if (c.length < minTouches) continue;
    const low = c[0]!;
    const high = c[c.length - 1]!;
    const mid = (low + high) / 2;
    const kind: ZoneKind = lastPrice !== undefined && Number.isFinite(lastPrice) && mid > lastPrice ? "resistance" : "support";
    const zone = srZone(kind, low, high);
    if (zone) zones.push(zone);
  }
  return zones;
}

export type BracketLevel = {
  role: "entry" | "stop" | "target";
  price: number;
  /** Distance from entry in price terms (0 for the entry). */
  distance: number;
  /** Distance from entry in R multiples: stop = -1, entry = 0, target = reward-to-risk. */
  r: number;
};

export type Bracket = {
  direction: Direction;
  /** Entry, stop, then take-profit levels in the order given. */
  levels: BracketLevel[];
  risk: number;
};

/**
 * Stop-loss and take-profit bracket around an entry. Pass one or more targets (scale-out ladders are fine).
 * Each target is reported in R multiples. Null unless the stop is on the loss side and every target on the win side.
 */
export function bracket(input: { direction: Direction; entry: number; stop: number; targets: readonly number[] }): Bracket | null {
  const { direction, entry, stop, targets } = input;
  if (!isDirection(direction) || !isPrice(entry) || !isPrice(stop) || targets.length === 0) return null;
  const long = direction === "long";
  if (long ? stop >= entry : stop <= entry) return null;
  for (const t of targets) if (!isPrice(t) || (long ? t <= entry : t >= entry)) return null;
  const risk = Math.abs(entry - stop);
  const level = (role: BracketLevel["role"], price: number): BracketLevel => ({
    role,
    price,
    distance: Math.abs(price - entry),
    r: role === "entry" ? 0 : (role === "stop" ? -1 : Math.abs(price - entry) / risk),
  });
  return { direction, risk, levels: [level("entry", entry), level("stop", stop), ...targets.map((t) => level("target", t))] };
}

export type Rect = { x: number; y: number; width: number; height: number };

/** Maps a price to a vertical pixel, or null when off-scale. Lightweight-charts: `(p) => series.priceToCoordinate(p)`. */
export type PriceToY = (price: number) => number | null;

/** Pixel rectangle for a price range between two x positions. Null when either price is off-scale. */
export function rectForRange(range: PriceRange, x1: number, x2: number, priceToY: PriceToY): Rect | null {
  if (!Number.isFinite(x1) || !Number.isFinite(x2)) return null;
  const yHigh = priceToY(range.high);
  const yLow = priceToY(range.low);
  if (yHigh === null || yLow === null || !Number.isFinite(yHigh) || !Number.isFinite(yLow)) return null;
  return { x: Math.min(x1, x2), y: Math.min(yHigh, yLow), width: Math.abs(x2 - x1), height: Math.abs(yLow - yHigh) };
}

/** The two rectangles of a risk-reward box: [riskRect, rewardRect]. Null when any edge is off-scale. */
export function riskRewardRects(box: RiskRewardBox, x1: number, x2: number, priceToY: PriceToY): [Rect, Rect] | null {
  const risk = rectForRange(box.riskZone, x1, x2, priceToY);
  const reward = rectForRange(box.rewardZone, x1, x2, priceToY);
  return risk && reward ? [risk, reward] : null;
}
