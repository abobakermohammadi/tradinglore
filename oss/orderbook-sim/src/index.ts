/**
 * Price-time priority limit order book with market sweeps and VWAP fills.
 * Pure TypeScript, no dependencies, deterministic: the same calls give the same book and fills.
 *
 * Rules: best price first; at one price the oldest resting order first (FIFO). A market order sweeps the
 * opposite side level by level; an unfilled remainder is reported, never queued. A limit order that crosses
 * the book trades first at the resting prices, then rests whatever is left. Education only: a toy book,
 * not a model of any real venue.
 */

export type Side = "buy" | "sell";

export type RestingOrder = {
  id: number;
  side: Side;
  price: number;
  /** Quantity still open. */
  qty: number;
  /** Arrival sequence; lower means earlier. */
  seq: number;
};

export type Fill = {
  /** The resting order that was hit. */
  makerId: number;
  price: number;
  qty: number;
};

export type Execution = {
  side: Side;
  requestedQty: number;
  filledQty: number;
  unfilledQty: number;
  fills: Fill[];
  /** Volume-weighted average fill price, or null when nothing filled. */
  vwap: number | null;
  /** Total price paid (buy) or received (sell). */
  notional: number;
  /** Fill price levels touched. */
  levelsTouched: number;
};

export type LimitResult = Execution & {
  /** Id of the order resting on the book after matching, or null when fully filled. */
  restingId: number | null;
};

export type Level = { price: number; qty: number; orders: number };

const validQty = (qty: number): boolean => Number.isFinite(qty) && qty > 0;
const validPrice = (price: number): boolean => Number.isFinite(price) && price > 0;

const summarise = (side: Side, requestedQty: number, fills: Fill[]): Execution => {
  let filledQty = 0;
  let notional = 0;
  const prices = new Set<number>();
  for (const f of fills) {
    filledQty += f.qty;
    notional += f.qty * f.price;
    prices.add(f.price);
  }
  return {
    side,
    requestedQty,
    filledQty,
    unfilledQty: requestedQty - filledQty,
    fills,
    vwap: filledQty > 0 ? notional / filledQty : null,
    notional,
    levelsTouched: prices.size,
  };
};

export class OrderBook {
  private bids: RestingOrder[] = [];
  private asks: RestingOrder[] = [];
  private nextId = 1;
  private nextSeq = 1;

  /** Best-first order for a side: bids high to low, asks low to high, ties by arrival. */
  private static better(side: Side) {
    return (a: RestingOrder, b: RestingOrder): number => {
      if (a.price !== b.price) return side === "buy" ? b.price - a.price : a.price - b.price;
      return a.seq - b.seq;
    };
  }

  private book(side: Side): RestingOrder[] {
    return side === "buy" ? this.bids : this.asks;
  }

  /** Rest a limit order without matching. Use `limit` for an order that may cross. Returns the id, or null for bad input. */
  add(side: Side, price: number, qty: number): number | null {
    if ((side !== "buy" && side !== "sell") || !validPrice(price) || !validQty(qty)) return null;
    const order: RestingOrder = { id: this.nextId++, side, price, qty, seq: this.nextSeq++ };
    const list = this.book(side);
    list.push(order);
    list.sort(OrderBook.better(side));
    return order.id;
  }

  /** Cancel a resting order. Returns true when it existed. */
  cancel(id: number): boolean {
    for (const list of [this.bids, this.asks]) {
      const i = list.findIndex((o) => o.id === id);
      if (i >= 0) {
        list.splice(i, 1);
        return true;
      }
    }
    return false;
  }

  bestBid(): number | null {
    return this.bids[0]?.price ?? null;
  }

  bestAsk(): number | null {
    return this.asks[0]?.price ?? null;
  }

  /** Best ask minus best bid, or null when a side is empty. */
  spread(): number | null {
    const bid = this.bestBid();
    const ask = this.bestAsk();
    return bid === null || ask === null ? null : ask - bid;
  }

  /** Midpoint of the best bid and ask, or null when a side is empty. */
  mid(): number | null {
    const bid = this.bestBid();
    const ask = this.bestAsk();
    return bid === null || ask === null ? null : (bid + ask) / 2;
  }

  /** Aggregated levels for a side, best first. */
  levels(side: Side, depth = Number.POSITIVE_INFINITY): Level[] {
    const out: Level[] = [];
    for (const o of this.book(side)) {
      const last = out[out.length - 1];
      if (last && last.price === o.price) {
        last.qty += o.qty;
        last.orders += 1;
      } else {
        if (out.length >= depth) break;
        out.push({ price: o.price, qty: o.qty, orders: 1 });
      }
    }
    return out;
  }

  /** Open orders, best first, as copies. */
  orders(side: Side): RestingOrder[] {
    return this.book(side).map((o) => ({ ...o }));
  }

  /** Match `qty` against the opposite side, stopping past `limitPrice` when one is given. Mutates the book. */
  private match(side: Side, qty: number, limitPrice: number | null): Fill[] {
    const opposite = this.book(side === "buy" ? "sell" : "buy");
    const fills: Fill[] = [];
    let remaining = qty;
    while (remaining > 0 && opposite.length > 0) {
      const maker = opposite[0]!;
      if (limitPrice !== null && (side === "buy" ? maker.price > limitPrice : maker.price < limitPrice)) break;
      const take = Math.min(remaining, maker.qty);
      fills.push({ makerId: maker.id, price: maker.price, qty: take });
      maker.qty -= take;
      remaining -= take;
      if (maker.qty <= 0) opposite.shift();
    }
    return fills;
  }

  /** Sweep the opposite side with a market order. Whatever the book cannot fill is reported as `unfilledQty`. */
  market(side: Side, qty: number): Execution | null {
    if ((side !== "buy" && side !== "sell") || !validQty(qty)) return null;
    return summarise(side, qty, this.match(side, qty, null));
  }

  /** Submit a limit order. It trades against anything it crosses, then the rest joins the back of its price queue. */
  limit(side: Side, price: number, qty: number): LimitResult | null {
    if ((side !== "buy" && side !== "sell") || !validPrice(price) || !validQty(qty)) return null;
    const exec = summarise(side, qty, this.match(side, qty, price));
    const restingId = exec.unfilledQty > 0 ? this.add(side, price, exec.unfilledQty) : null;
    return { ...exec, restingId };
  }

  /** Dry run: what a market order would do right now, without changing the book. */
  quote(side: Side, qty: number): Execution | null {
    if ((side !== "buy" && side !== "sell") || !validQty(qty)) return null;
    const fills: Fill[] = [];
    let remaining = qty;
    for (const o of this.book(side === "buy" ? "sell" : "buy")) {
      if (remaining <= 0) break;
      const take = Math.min(remaining, o.qty);
      fills.push({ makerId: o.id, price: o.price, qty: take });
      remaining -= take;
    }
    return summarise(side, qty, fills);
  }
}

/**
 * Slippage of an execution against a reference price (usually the mid before the order), as a fraction.
 * Positive means worse than the reference for the taker. Null when nothing filled or the reference is bad.
 */
export function slippage(exec: Execution, reference: number): number | null {
  if (exec.vwap === null || !validPrice(reference)) return null;
  return exec.side === "buy" ? (exec.vwap - reference) / reference : (reference - exec.vwap) / reference;
}
