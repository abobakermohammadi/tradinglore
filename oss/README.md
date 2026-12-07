# TradingLore open source

Small, useful, self-contained pieces of [TradingLore](https://tradinglore.com), released under the MIT licence. No app secrets, no app imports, no curriculum or course content, no dependencies. Education only.

Nothing here is on npm yet: clone the repository and copy the folder you need.

| Package | What it does |
| --- | --- |
| [`@tradinglore/calculators`](./calculators) | Position size, risk-reward, stop-loss, pip and tick value, Kelly, expectancy, drawdown recovery, symbol decoders |
| [`@tradinglore/candle-gen`](./candle-gen) | Seeded, deterministic OHLCV candles with trend, range and breakout regimes |
| [`@tradinglore/orderbook-sim`](./orderbook-sim) | Price-time priority order book with market sweeps and VWAP fills |
| [`@tradinglore/risk-of-ruin`](./risk-of-ruin) | Seeded Monte Carlo risk-of-ruin and drawdown simulator |
| [`@tradinglore/session-clocks`](./session-clocks) | Forex market sessions and overlaps, daylight-saving aware |
| [`@tradinglore/chart-annotations`](./chart-annotations) | Geometry for risk-reward boxes, support/resistance zones and SL/TP brackets |

`@tradinglore/chart-lite` (a small candlestick renderer) is not shipped yet: the app's chart is tied to its drawing tools and styles, so it needs a clean rewrite rather than an extraction.

Ground rules, enforced by a test: packages never import `@tq/*` or app code, and `apps/web/tsconfig.json` never includes this folder. Some app files import the calculators and candle packages by relative path so the site runs the same code you can read here; the other packages are standalone copies.

Each package has its own README, MIT LICENSE, tests and `tsconfig`. Run all tests from the repo root with `npx vitest run oss`.
