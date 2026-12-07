# @tradinglore/session-clocks

Forex market-session maths: Sydney, Tokyo, London and New York. Which sessions are open at an instant, when each next opens or closes, overlap windows, and a day strip for drawing a timeline. Daylight saving is handled by `Intl` and IANA time zones, so there is no hand-written offset table. Zero dependencies.

## Install

```sh
npm install @tradinglore/session-clocks
```

## Use

```ts
import { SESSIONS, openSessions, nextChange, dayStrip, overlapWindows } from "@tradinglore/session-clocks";

const now = new Date("2026-06-10T13:30:00Z");
openSessions(now).map((s) => s.id); // ["london", "new-york"]

const london = SESSIONS.find((s) => s.id === "london")!;
nextChange(london, now); // { opens: false, at: Date }

const strip = dayStrip(now, "Europe/London");
overlapWindows(strip); // e.g. London/New York overlap
```

Hours follow the usual forex-desk convention, not the official opening hours of any one exchange. Sessions are closed on the local Saturday and Sunday. All functions take the time as an argument, so results are deterministic and testable.

## Licence

MIT. Copyright (c) 2026 TradingLore contributors. See [LICENSE](./LICENSE).

Education only. Simulated maths for learning, not financial advice. No live prices, no real money.
