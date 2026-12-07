/**
 * Order-type fill simulator. Runs one order against a scripted price path and says where, and whether, it fills.
 * Pure and deterministic: same input, same output. No network, no randomness, no live prices. Education only.
 *
 * Rules, kept deliberately simple so they can be read in a minute:
 * - The path is a list of mid prices, one per step. Step 0 is the moment the order is placed.
 * - bid = mid - spread/2 and ask = mid + spread/2. A buy trades at the ask, a sell at the bid.
 * - Market: fills at step 0 at the touch price, plus slippage against you.
 * - Limit: fills when the touch price reaches your limit. If it is already there when placed, you get the touch
 *   price (which is equal or better). Later, a resting limit fills at exactly your limit price. No slippage.
 * - Stop: waits. A buy stop triggers when the ask rises to the stop, a sell stop when the bid falls to it.
 *   Then it becomes a market order, so it fills at the touch price plus slippage. In a gap that can be far from the stop.
 * - Stop-limit: waits for the same trigger, then becomes a limit order. If the price has already run past the
 *   limit, it does not fill and may never fill.
 * - A resting limit is assumed to fill the moment the price touches it. Real queues are slower.
 */

export type OrderType = "market" | "limit" | "stop" | "stop-limit";
export type OrderSide = "buy" | "sell";

export interface OrderSimInput {
  type: OrderType;
  side: OrderSide;
  /** Required for limit and stop-limit. */
  limitPrice?: number;
  /** Required for stop and stop-limit. */
  stopPrice?: number;
  /** Bid-ask gap in price units. Default 0. */
  spread?: number;
  /** Extra price you give up on market-style fills, in price units. Default 0. */
  slippage?: number;
  /** Mid prices, one per step. Step 0 is when the order is placed. */
  path: number[];
}

export type StepState = "waiting" | "triggered" | "filled" | "after";

export interface OrderSimStep {
  step: number;
  mid: number;
  bid: number;
  ask: number;
  state: StepState;
}

export type OrderOutcome = "filled" | "never-triggered" | "triggered-not-filled" | "limit-not-reached";

export interface OrderSimResult {
  filled: boolean;
  outcome: OrderOutcome;
  fillStep: number | null;
  fillPrice: number | null;
  /** Step where a stop or stop-limit triggered, or null. */
  triggerStep: number | null;
  /** The price you could see when you placed it: the ask for a buy, the bid for a sell. */
  touchAtPlacement: number;
  /** How much worse than the mid price the fill was, per unit. Negative means better. Null if unfilled. */
  costVsMid: number | null;
  /** For stops: how much worse the fill was than the stop price. Null otherwise. */
  pastStop: number | null;
  steps: OrderSimStep[];
  /** One plain-English sentence for the result. */
  summary: string;
}

const r6 = (n: number) => Math.round(n * 1e6) / 1e6;
const EPS = 1e-9;
const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const okNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

type Quote = { step: number; mid: number; bid: number; ask: number };

/**
 * Simulates one order. Returns null when the input cannot describe an order: an empty or non-positive path,
 * a negative spread or slippage, or a missing limit or stop price for the chosen type.
 */
export function simulateOrder(input: OrderSimInput): OrderSimResult | null {
  const { type, side, path } = input ?? ({} as OrderSimInput);
  const spread = input?.spread ?? 0;
  const slippage = input?.slippage ?? 0;
  if (!["market", "limit", "stop", "stop-limit"].includes(type) || (side !== "buy" && side !== "sell")) return null;
  if (!Array.isArray(path) || path.length === 0 || !path.every(okNum)) return null;
  if (!Number.isFinite(spread) || spread < 0 || !Number.isFinite(slippage) || slippage < 0) return null;
  const needsLimit = type === "limit" || type === "stop-limit";
  const needsStop = type === "stop" || type === "stop-limit";
  if (needsLimit && !okNum(input.limitPrice)) return null;
  if (needsStop && !okNum(input.stopPrice)) return null;
  const limit = input.limitPrice as number;
  const stop = input.stopPrice as number;
  const buy = side === "buy";

  const quotes: Quote[] = path.map((mid, step) => ({ step, mid, bid: r6(mid - spread / 2), ask: r6(mid + spread / 2) }));
  const touch = (q: Quote) => (buy ? q.ask : q.bid);
  // A buy limit is reached when the ask falls to it. A sell limit when the bid rises to it.
  const limitTouched = (q: Quote) => (buy ? q.ask <= limit + EPS : q.bid >= limit - EPS);
  // A buy stop triggers when the ask rises to it. A sell stop when the bid falls to it.
  const stopTouched = (q: Quote) => (buy ? q.ask >= stop - EPS : q.bid <= stop + EPS);
  const slipped = (q: Quote) => r6(buy ? q.ask + slippage : q.bid - slippage);

  let triggerStep: number | null = null;
  let fillStep: number | null = null;
  let fillPrice: number | null = null;
  let limitPlacedAt: number | null = type === "limit" ? 0 : null;

  for (const q of quotes) {
    if (type === "market") { fillStep = q.step; fillPrice = slipped(q); break; }
    if (needsStop && triggerStep === null) {
      if (!stopTouched(q)) continue;
      triggerStep = q.step;
      if (type === "stop") { fillStep = q.step; fillPrice = slipped(q); break; }
      limitPlacedAt = q.step;
    }
    if (limitPlacedAt !== null && limitTouched(q)) {
      fillStep = q.step;
      fillPrice = q.step === limitPlacedAt ? r6(buy ? Math.min(limit, q.ask) : Math.max(limit, q.bid)) : limit;
      break;
    }
  }

  const steps: OrderSimStep[] = quotes.map((q) => ({
    ...q,
    state: fillStep !== null && q.step === fillStep ? "filled" : fillStep !== null && q.step > fillStep ? "after" : triggerStep !== null && q.step === triggerStep ? "triggered" : "waiting",
  }));

  const filled = fillStep !== null && fillPrice !== null;
  const midAtFill = filled ? quotes[fillStep!]!.mid : null;
  const costVsMid = filled ? r6(buy ? fillPrice! - midAtFill! : midAtFill! - fillPrice!) : null;
  const pastStop = filled && needsStop ? r6(buy ? fillPrice! - stop : stop - fillPrice!) : null;
  const outcome: OrderOutcome = filled ? "filled" : type === "limit" ? "limit-not-reached" : triggerStep === null ? "never-triggered" : "triggered-not-filled";
  const verb = buy ? "buy" : "sell";
  const last = path.length - 1;

  let summary: string;
  if (filled) {
    const base = `Your ${type} ${verb} filled at ${fmt(fillPrice!)} on step ${fillStep}.`;
    const extra = type === "market" ? ` That is the ${buy ? "ask" : "bid"} of ${fmt(touch(quotes[fillStep!]!))}${slippage > 0 ? ` plus ${fmt(slippage)} slippage` : ""}.`
      : type === "limit" ? (fillStep === 0 ? ` It was marketable when placed, so you got the current ${buy ? "ask" : "bid"}.` : " The price came to your limit and the order filled at your limit price.")
      : type === "stop" ? ` The stop triggered on step ${triggerStep}, then it ran as a market order${pastStop !== null && pastStop > EPS ? `, ${fmt(pastStop)} worse than your stop price` : ""}.`
      : ` The stop triggered on step ${triggerStep}, then the limit order filled.`;
    summary = base + extra;
  } else if (outcome === "limit-not-reached") summary = `No fill. The ${buy ? "ask" : "bid"} never reached your limit of ${fmt(limit)} in ${path.length} steps, so the order was still waiting at the end.`;
  else if (outcome === "never-triggered") summary = `No fill. The price never reached your stop of ${fmt(stop)}, so the order never woke up.`;
  else summary = `No fill. The stop triggered on step ${triggerStep}, but the price had already moved past your limit of ${fmt(limit)} and did not come back by step ${last}. This is the risk of a stop-limit.`;

  return { filled, outcome, fillStep, fillPrice, triggerStep, touchAtPlacement: touch(quotes[0]!), costVsMid, pastStop, steps, summary };
}

export interface OrderSimPath { id: string; name: string; blurb: string; offsets: number[] }

/** Scripted price paths as offsets from a start price. 24 steps each. */
export const ORDER_SIM_PATHS: readonly OrderSimPath[] = [
  { id: "dip-recover", name: "Dip, then recover", blurb: "Falls about one point, then climbs back past the start.", offsets: [0, -0.1, -0.2, -0.35, -0.5, -0.6, -0.75, -0.9, -1.0, -1.1, -0.95, -0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.35, 0.5, 0.65, 0.8, 0.9, 1.0, 1.1] },
  { id: "steady-climb", name: "Steady climb", blurb: "Rises with small wobbles. Good for seeing buy stops and sell limits.", offsets: [0, 0.1, 0.15, 0.3, 0.4, 0.45, 0.6, 0.7, 0.8, 0.85, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.65, 1.7, 1.85, 1.95, 2.05, 2.15, 2.25, 2.3] },
  { id: "spike-fade", name: "Spike, then fade", blurb: "Jumps over two points, then gives it all back and more.", offsets: [0, 0.1, 0.25, 0.45, 0.8, 1.3, 1.9, 2.2, 1.9, 1.5, 1.1, 0.8, 0.5, 0.3, 0.1, -0.1, -0.3, -0.45, -0.6, -0.7, -0.8, -0.85, -0.9, -0.9] },
  { id: "gap-down", name: "Gap down", blurb: "Quiet, then the price jumps down 2.4 points in one step.", offsets: [0, 0.05, 0.1, 0, 0.05, 0.1, 0, -0.05, -2.4, -2.5, -2.45, -2.6, -2.55, -2.5, -2.4, -2.35, -2.3, -2.2, -2.15, -2.1, -2, -1.95, -1.9, -1.85] },
  { id: "chop", name: "Choppy sideways", blurb: "Bounces around the start. Nothing trends.", offsets: [0, 0.3, -0.2, 0.4, -0.3, 0.5, -0.4, 0.3, -0.5, 0.4, -0.3, 0.2, -0.4, 0.5, -0.2, 0.3, -0.5, 0.4, -0.3, 0.2, -0.1, 0.3, -0.2, 0.1] },
];

/** A preset path as mid prices from a start price, or null for an unknown id or a start that is not positive. */
export function pathFromPreset(id: string, start: number): number[] | null {
  const preset = ORDER_SIM_PATHS.find((p) => p.id === id);
  if (!preset || !okNum(start)) return null;
  const prices = preset.offsets.map((o) => r6(start + o));
  return prices.every(okNum) ? prices : null;
}
