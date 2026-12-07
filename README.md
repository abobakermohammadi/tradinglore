# TradingLore open source

Small, useful, self-contained pieces of [TradingLore](https://tradinglore.com), released under the MIT licence. No app secrets, no app imports, no curriculum or course content, no dependencies. Education only.

Nothing here is on npm yet: clone the repository and copy the folder you need.

| Package | What it does |
| --- | --- |
| [`@tradinglore/calculators`](./oss/calculators) | Position size, risk-reward, stop-loss, pip and tick value, Kelly, expectancy, drawdown recovery, symbol decoders |
| [`@tradinglore/candle-gen`](./oss/candle-gen) | Seeded, deterministic OHLCV candles with trend, range and breakout regimes |
| [`@tradinglore/orderbook-sim`](./oss/orderbook-sim) | Price-time priority order book with market sweeps and VWAP fills |
| [`@tradinglore/risk-of-ruin`](./oss/risk-of-ruin) | Seeded Monte Carlo risk-of-ruin and drawdown simulator |
| [`@tradinglore/session-clocks`](./oss/session-clocks) | Forex market sessions and overlaps, daylight-saving aware |
| [`@tradinglore/chart-annotations`](./oss/chart-annotations) | Geometry for risk-reward boxes, support/resistance zones and SL/TP brackets |

`@tradinglore/chart-lite` (a small candlestick renderer) is not shipped yet: the app's chart is tied to its drawing tools and styles, so it needs a clean rewrite rather than an extraction.

Packages never import app code. The TradingLore site runs the calculators and candle code from these packages; the others are standalone copies.

Each package has its own README, MIT LICENSE, tests and `tsconfig`. Run all tests from the repo root with `npx vitest run oss`.
