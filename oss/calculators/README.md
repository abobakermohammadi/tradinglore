# @tradinglore/calculators

Position size, risk-reward, stop-loss, pip and tick value, Kelly fraction, expectancy and drawdown-recovery maths for traders, plus symbol decoders and an order fill simulator. Pure TypeScript, zero dependencies, fully typed.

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
| `tickValue` | `tickSize * pointValue` (futures, per contract) |
| `kellyFraction` | `p - (1 - p) / payoffRatio` (a ceiling, not a recommendation; see `fractionalKelly`) |
| `expectancy`, `gainToRecover`, `breakevenWinRate` | expectancy in R, gain needed after a loss, win rate to break even |

`rate` is the quote currency to account currency rate (use 1 when they match). Results exclude fees, slippage, contract multipliers and broker rules. Education only, not financial advice.

## Symbol decoders and the order simulator

```ts
import { decodeFuturesSymbol, buildFuturesSymbol, decodeOccSymbol, buildOccSymbol, simulateOrder, pathFromPreset } from "@tradinglore/calculators";
```

| Function | What it does |
| --- | --- |
| `decodeFuturesSymbol("ESZ6", { referenceYear: 2026 })` | Root `ES`, month `Z` (December), year 2026. Reads 1, 2 or 4 year digits and an optional leading slash. A single digit means the next year ending in it. |
| `buildFuturesSymbol("ES", 12, 2026, 1)` | `"ESZ6"`. The last argument is how many year digits to write (1, 2 or 4). |
| `FUTURES_MONTH_TABLE`, `futuresMonthCode(month)` | The twelve codes F G H J K M N Q U V X Z, with month names and the quarterly flag. |
| `describeFuturesSymbolProblem(text)` | A plain reason a symbol failed to decode, or `null`. |
| `decodeOccSymbol("AAPL  251219C00200000")` | Root, expiry (with weekday and third-Friday flag), call or put, strike. Accepts the padded 21-character form, the compact form and an `O:` prefix. |
| `buildOccSymbol({ root, expiry, type, strike })` | The 21-character symbol. Strike is written times 1000 in 8 digits, so 200 becomes `00200000`. |
| `describeOccSymbolProblem(text)` | A plain reason an option symbol failed to decode, or `null`. |
| `simulateOrder({ type, side, limitPrice, stopPrice, spread, slippage, path })` | Runs a market, limit, stop or stop-limit order along a list of mid prices. Returns the fill step and price, the trigger step, cost against mid, how far past a stop it filled, per-step bid and ask, and a one-sentence summary. The rules are listed at the top of `src/orders.ts`. |
| `ORDER_SIM_PATHS`, `pathFromPreset(id, start)` | Five scripted 24-step price paths to run orders against. |
| `workPositionSize`, `workRiskReward`, `workStopLoss`, `workPipValue` | The four calculators as numbered steps with your numbers, for example `"10,000 x 1% = 100"`. `null` when the plain calculator returns `null`. |
| `breakevenWinRate(rewardToRisk, costInR)` | `(1 + cost) / (R + 1)` as a fraction. `breakevenTable(ratios, cost)` builds a table of them. |
| `gainToRecover(lossPercent)`, `lossRecoveredBy(gainPercent)`, `recoveryCurve()` | `L / (1 - L)` and its inverse, plus points for a recovery curve. |
| `expectancy({ winRatePercent, avgWinR, avgLossR, costInR })` | Expectancy in R after costs, profit factor and the break-even win rate for those averages. |

These functions return `null` for input that cannot describe the thing, and never throw. The futures decoder takes the reference year as an argument so it stays deterministic. The simulator uses made-up paths, not market data. Education only.

Free pages built on these: [futures month codes](https://tradinglore.com/tools/futures-month-codes), [option symbol decoder](https://tradinglore.com/tools/option-symbol-decoder), [order fill simulator](https://tradinglore.com/tools/order-fill-simulator), [break-even win rate](https://tradinglore.com/tools/breakeven-win-rate), [drawdown recovery](https://tradinglore.com/tools/drawdown-recovery) and [expectancy](https://tradinglore.com/tools/expectancy-calculator).

Try the calculators live: [tradinglore.com/tools](https://tradinglore.com/tools/position-size).

## Develop

```sh
npm test      # from this folder: vitest through the repo root
npm run build # emits dist/ (ESM + .d.ts)
```

## Licence

MIT, Copyright (c) 2026 TradingLore. Made by [TradingLore](https://tradinglore.com).
