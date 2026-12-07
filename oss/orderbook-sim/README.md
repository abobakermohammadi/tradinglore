# @tradinglore/orderbook-sim

A small price-time priority limit order book. Rest limit orders, sweep the book with a market order, and read the VWAP fill, slippage and the levels you walked through. Deterministic, no clocks, no randomness, zero dependencies.

Why: spreads and thin books are where "the price on the chart" and "the price you got" part ways. This lets you see it happen.

## Install

```sh
npm install @tradinglore/orderbook-sim
```

## Use

```ts
import { OrderBook, slippage } from "@tradinglore/orderbook-sim";

const book = new OrderBook();
book.add("sell", 101, 5);
book.add("sell", 102, 10);
book.add("buy", 100, 4);

book.spread(); // 1
const preview = book.quote("buy", 12); // dry run, book unchanged
preview?.vwap; // (5 * 101 + 7 * 102) / 12

const fill = book.market("buy", 12); // sweeps 101 then 102
slippage(fill!, 100.5); // fraction worse than the mid before the order

book.limit("buy", 101, 20); // trades what crosses, rests the remainder
```

Rules: best price first, oldest first at one price. A market order's unfilled remainder is reported as `unfilledQty`, never queued. This is a toy book for learning, not a model of any real exchange.

## Licence

MIT. Copyright (c) 2026 TradingLore contributors. See [LICENSE](./LICENSE).

Education only. Simulated maths for learning, not financial advice. No live prices, no real money.
