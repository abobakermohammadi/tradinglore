# @tradinglore/risk-of-ruin

A seeded Monte Carlo simulator for risk of ruin. Give it a win rate, a reward-to-risk ratio and a bet size (percent of current equity) and it returns equity paths, the chance of a deep drawdown, and percentile bands. Same seed, same answer. Zero dependencies.

Why: most people judge a strategy by its win rate. The bet size decides whether it survives. This makes that visible.

## Install

```sh
npm install @tradinglore/risk-of-ruin
```

## Use

```ts
import { DEFAULT_INPUTS, simulate, validateInputs } from "@tradinglore/risk-of-ruin";

const inputs = { ...DEFAULT_INPUTS, winRatePct: 50, rewardRisk: 1, riskPct: 10, trades: 100, ruinDrawdownPct: 50 };
if (validateInputs(inputs) === null) {
  const result = simulate(inputs, 42, 1000); // seed 42, 1000 paths
  result.ruinProbability; // 0 to 1: share of paths that fell 50% from their own peak
  result.p5; result.p50; result.p95; // per-trade percentile curves
  result.drawdownMedian; // typical worst drawdown
}
```

Model: every trade risks a fixed percent of the current equity. A win adds `riskPct * rewardRisk`, a loss takes `riskPct`. A path is ruined the first time it sits `ruinDrawdownPct` or more below its own high; it then stops trading. Extra helpers: `expectancyR`, `growthPerTrade`, `mulberry32`, `quantileSorted`.

It is a random draw, not a forecast. It ignores costs, streaks and changing markets.

## Licence

MIT. Copyright (c) 2026 TradingLore contributors. See [LICENSE](./LICENSE).

Education only. Simulated maths for learning, not financial advice. No live prices, no real money.
