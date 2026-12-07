# @tradinglore/chart-annotations

Pure geometry for chart overlays: the risk-reward box, support/resistance zones and a stop-loss / take-profit bracket. It computes levels, zones and rectangles from prices. It does not draw, so it works with any chart. Zero dependencies.

## Install

```sh
npm install @tradinglore/chart-annotations
```

## Use

```ts
import { bracket, riskRewardBox, riskRewardRects, srZoneAround, zonesFromTouches, targetForRatio } from "@tradinglore/chart-annotations";

const box = riskRewardBox({ direction: "long", entry: 100, stop: 95, target: 115 });
// { ratio: 3, riskZone: { low: 95, high: 100 }, rewardZone: { low: 100, high: 115 }, ... }

targetForRatio({ direction: "long", entry: 100, stop: 95, ratio: 2 }); // 110
srZoneAround("support", 100, 0.5); // { low: 99.5, high: 100.5, ... }
zonesFromTouches([100, 100.2, 120, 120.1], 0.5, 2, 110); // clusters of touches, labelled against price 110
bracket({ direction: "long", entry: 100, stop: 98, targets: [102, 104] }); // levels with R multiples
```

Everything returns `null` for shapes that cannot exist (stop on the wrong side, non-positive prices). To draw, pass a price-to-pixel function to `rectForRange` or `riskRewardRects`.

## Optional: a lightweight-charts primitive

This is an example, not part of the package: the core has no chart dependency.

```ts
import type { ISeriesApi, ISeriesPrimitive, SeriesAttachedParameter, Time } from "lightweight-charts";
import { riskRewardBox, riskRewardRects } from "@tradinglore/chart-annotations";

const box = riskRewardBox({ direction: "long", entry: 100, stop: 95, target: 115 })!;

class BoxPrimitive implements ISeriesPrimitive<Time> {
  private series: ISeriesApi<"Candlestick"> | null = null;
  attached({ series }: SeriesAttachedParameter<Time>) { this.series = series as ISeriesApi<"Candlestick">; }
  paneViews() {
    const series = this.series;
    return [{
      renderer: () => ({
        draw: (target: { useMediaCoordinateSpace: (cb: (scope: { context: CanvasRenderingContext2D }) => void) => void }) => {
          if (!series) return;
          target.useMediaCoordinateSpace(({ context }) => {
            const rects = riskRewardRects(box, 40, 240, (p) => series.priceToCoordinate(p));
            if (!rects) return;
            context.fillStyle = "rgba(239,83,80,0.18)"; // risk half
            context.fillRect(rects[0].x, rects[0].y, rects[0].width, rects[0].height);
            context.fillStyle = "rgba(38,166,154,0.18)"; // reward half
            context.fillRect(rects[1].x, rects[1].y, rects[1].width, rects[1].height);
          });
        },
      }),
    }];
  }
}
// candleSeries.attachPrimitive(new BoxPrimitive());
```

## Licence

MIT. Copyright (c) 2026 TradingLore contributors. See [LICENSE](./LICENSE).

Education only. Simulated maths for learning, not financial advice. No live prices, no real money.
