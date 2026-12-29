# TradingLore: open source trading tools in TypeScript

Trading calculators, a candlestick (OHLCV) data generator, an order book simulator, a Monte Carlo risk of ruin simulator, forex session clocks and chart geometry. Small packages, zero dependencies, MIT licence.

They come from [TradingLore](https://tradinglore.com), a free course that teaches beginners how markets and charts work. Education only, not financial advice.

**Try them in the browser:** [position size calculator](https://tradinglore.com/tools/position-size) · [risk of ruin simulator](https://tradinglore.com/tools/risk-of-ruin) · [order fill simulator](https://tradinglore.com/tools/order-fill-simulator) · [forex session clocks](https://tradinglore.com/tools/market-sessions) · [all free tools](https://tradinglore.com/tools)

## Packages

| Package | What it does |
| --- | --- |
| [`@tradinglore/calculators`](./oss/calculators) | Position size, risk-reward, stop-loss, pip and tick value, Kelly, expectancy, drawdown recovery, futures and option symbol decoders |
| [`@tradinglore/candle-gen`](./oss/candle-gen) | Fake but realistic OHLCV candles for demos and tests. Same seed, same chart, with trend, range and breakout regimes |
| [`@tradinglore/orderbook-sim`](./oss/orderbook-sim) | Price-time priority order book with market sweeps and VWAP fills, so you can see slippage happen |
| [`@tradinglore/risk-of-ruin`](./oss/risk-of-ruin) | Seeded Monte Carlo simulator for risk of ruin and drawdown |
| [`@tradinglore/session-clocks`](./oss/session-clocks) | Sydney, Tokyo, London and New York forex sessions and overlaps, daylight saving included |
| [`@tradinglore/chart-annotations`](./oss/chart-annotations) | Geometry for risk-reward boxes, support and resistance zones and stop-loss / take-profit brackets. Works with any chart library |

## Use one

The packages are not on npm yet. Clone the repository and copy the folder you need:

```bash
git clone https://github.com/abobakermohammadi/tradinglore
```

```ts
import { positionSize } from "@tradinglore/calculators";

positionSize({ accountSize: 10_000, riskPercent: 1, entry: 1.1, stop: 1.095, direction: "long" });
// 20000 units
```

Each package has its own README, licence and tests. The TradingLore site runs the calculators and candle code from these packages. The others are standalone copies.

## Found a wrong number?

Open an issue with the inputs, what you got and what you expected. Checking our maths is the reason this is public.

MIT licence. The TradingLore team.
