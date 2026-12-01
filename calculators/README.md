# @tradinglore/calculators

Position size, risk-reward, stop-loss and pip value maths for traders. Pure TypeScript, zero dependencies, fully typed.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![npm version](https://img.shields.io/npm/v/@tradinglore/calculators.svg)](https://www.npmjs.com/package/@tradinglore/calculators)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](https://www.typescriptlang.org/)
[![tests](https://img.shields.io/badge/tests-passing-brightgreen.svg)](./tests)

![positionSize example](./docs/preview.svg)

## Install

```sh
npm install @tradinglore/calculators
```

## Use

```ts
import { positionSize, riskReward, stopLossAmount, pipValue } from "@tradinglore/calculators";

const units = positionSize({ accountSize: 10_000, riskPercent: 1, entry: 1.1, stop: 1.095, direction: "long" });
// 20000  (risk 100 / stop distance 0.005)

riskReward({ entry: 1.1, stop: 1.095, target: 1.11, direction: "long" }); // 2
stopLossAmount({ units: 10_000, entry: 1.1, stop: 1.095, direction: "long" }); // 50
pipValue({ units: 10_000, pipSize: 0.0001, quoteToAccountRate: 1 }); // 1
```

Every function returns `null` for inputs that cannot describe a real trade (stop on the wrong side, zero distance, risk outside 0-100%, non-finite numbers). It never throws and never returns `NaN`.

| Function | Formula |
| --- | --- |
| `positionSize` | `(account * risk% / 100) / (abs(entry - stop) * rate)` |
| `riskReward` | `abs(target - entry) / abs(entry - stop)` |
| `stopLossAmount` | `units * abs(entry - stop) * rate` |
| `pipValue` | `units * pipSize * rate` |
| `stopDistanceInPips` | `abs(entry - stop) / pipSize` |

`rate` is the quote currency to account currency rate (use 1 when they match). Results exclude fees, slippage, contract multipliers and broker rules. Education only, not financial advice.

Try them live: [tradinglore.com/tools](https://tradinglore.com/tools/position-size).

## Develop

```sh
npm test      # from this folder: vitest through the repo root
npm run build # emits dist/ (ESM + .d.ts)
```

## Licence

MIT, Copyright (c) 2026 TradingLore. Made by [TradingLore](https://tradinglore.com).
