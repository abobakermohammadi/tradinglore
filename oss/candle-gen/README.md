# @tradinglore/candle-gen

A deterministic, seeded OHLCV candle generator. Give it a seed and it returns the same realistic-looking candles every time, with optional `trend`, `range` and `breakout` regimes. Built for practice charts, lessons, demos and tests. Zero dependencies.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![npm version](https://img.shields.io/npm/v/@tradinglore/candle-gen.svg)](https://www.npmjs.com/package/@tradinglore/candle-gen)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](https://www.typescriptlang.org/)
[![tests](https://img.shields.io/badge/tests-passing-brightgreen.svg)](./tests)

![A trend, a range and a breakout generated from fixed seeds](./docs/preview.svg)

## Install

```sh
npm install @tradinglore/candle-gen
```

## Use

```ts
import { generateCandles } from "@tradinglore/candle-gen";

// Same seed, same candles. Always.
const candles = generateCandles({ seed: "lesson-1", bars: 120, timeframe: "1d" });

// Force one market shape: "trend" | "range" | "breakout"
const breakout = generateCandles({ seed: 7, bars: 100, regime: "breakout", bias: "up" });
// breakout[60].regime === "breakout", quiet range before it, trend after it
```

Each candle is `{ timestamp, open, high, low, close, volume, regime }`. Without `regime`, the series mixes trend, range, chop, breakout, crash and spike phases.

## Options

| Option | Default | Meaning |
| --- | --- | --- |
| `seed` | required | number or string; fixes the output |
| `bars` | required | positive integer |
| `timeframe` | `"1d"` | `"1h"`, `"4h"` or `"1d"` |
| `start` | 2020-01-01 UTC | timestamp (ms) or `Date` of the first bar |
| `initialPrice` | `100` | first open |
| `initialVolatility` | `0.012` | starting daily volatility |
| `regime` | mixed | `"trend"`, `"range"` or `"breakout"` |
| `bias` | from the seed | `"up"` or `"down"` for `trend` and `breakout` |

The model uses fat-tailed (Student-t) returns, persistent volatility, gaps and wicks. The data is synthetic: it is not historical market data and must not be presented as such. It is an educational shape model, not a forecasting or execution model.

## Develop

```sh
npm test      # from this folder: vitest through the repo root
npm run build # emits dist/ (ESM + .d.ts)
```

## Education only

Synthetic data for learning and tests. It is not market data and not financial advice.

## Licence

MIT, Copyright (c) 2026 TradingLore. Made by [TradingLore](https://tradinglore.com).
