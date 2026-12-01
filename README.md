# TradingLore open source

Small, useful, self-contained pieces of [TradingLore](https://tradinglore.com), released under the MIT licence. No app secrets, no app imports, no dependencies.

| Package | What it does |
| --- | --- |
| [`@tradinglore/calculators`](./calculators) | Position size, risk-reward, stop-loss and pip value maths |
| [`@tradinglore/candles`](./candles) | Seeded, deterministic OHLCV candles with trend, range and breakout regimes |

`@tradinglore/chart-lite` (a small candlestick renderer) is not shipped yet: the app's chart is tied to its drawing tools and styles, so it needs a clean rewrite rather than an extraction.

The app imports these packages from this folder, so what you read here is what runs on the site.

Each package has its own README, MIT LICENSE, tests and `tsconfig`. Run all tests from the repo root with `npx vitest run oss`.
