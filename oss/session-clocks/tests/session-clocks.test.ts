import { describe, expect, it } from "vitest";
import { SESSIONS, dayStrip, formatDuration, formatHm, isSessionOpen, localMidnight, nextChange, offsetMinutes, openSessions, overlapWindows, runsOf, sessionWindow, zonedParts } from "../src/index.ts";

const S = Object.fromEntries(SESSIONS.map((s) => [s.id, s]));
const at = (iso: string) => new Date(iso);

describe("zone offsets across daylight saving", () => {
  it("London: GMT then BST (starts Sunday 29 March 2026)", () => {
    expect(offsetMinutes(at("2026-03-28T12:00:00Z"), "Europe/London")).toBe(0);
    expect(offsetMinutes(at("2026-03-30T12:00:00Z"), "Europe/London")).toBe(60);
  });
  it("London: BST back to GMT (Sunday 25 October 2026)", () => {
    expect(offsetMinutes(at("2026-10-24T12:00:00Z"), "Europe/London")).toBe(60);
    expect(offsetMinutes(at("2026-10-26T12:00:00Z"), "Europe/London")).toBe(0);
  });
  it("New York: EST then EDT (Sunday 8 March 2026) and back (Sunday 1 November 2026)", () => {
    expect(offsetMinutes(at("2026-03-07T12:00:00Z"), "America/New_York")).toBe(-300);
    expect(offsetMinutes(at("2026-03-09T12:00:00Z"), "America/New_York")).toBe(-240);
    expect(offsetMinutes(at("2026-10-31T12:00:00Z"), "America/New_York")).toBe(-240);
    expect(offsetMinutes(at("2026-11-02T12:00:00Z"), "America/New_York")).toBe(-300);
  });
  it("Sydney runs the other way round, Tokyo never moves", () => {
    expect(offsetMinutes(at("2026-01-15T12:00:00Z"), "Australia/Sydney")).toBe(660);
    expect(offsetMinutes(at("2026-07-15T12:00:00Z"), "Australia/Sydney")).toBe(600);
    expect(offsetMinutes(at("2026-01-15T12:00:00Z"), "Asia/Tokyo")).toBe(540);
    expect(offsetMinutes(at("2026-07-15T12:00:00Z"), "Asia/Tokyo")).toBe(540);
  });
});

describe("isSessionOpen", () => {
  it("London opens at 08:00 local on both sides of the clock change", () => {
    // Friday 27 March 2026 is GMT: 08:00 local = 08:00Z
    expect(isSessionOpen(S.london, at("2026-03-27T07:59:00Z"))).toBe(false);
    expect(isSessionOpen(S.london, at("2026-03-27T08:00:00Z"))).toBe(true);
    // Monday 30 March 2026 is BST: 08:00 local = 07:00Z
    expect(isSessionOpen(S.london, at("2026-03-30T06:59:00Z"))).toBe(false);
    expect(isSessionOpen(S.london, at("2026-03-30T07:00:00Z"))).toBe(true);
    expect(isSessionOpen(S.london, at("2026-03-30T15:59:00Z"))).toBe(true);
    expect(isSessionOpen(S.london, at("2026-03-30T16:00:00Z"))).toBe(false);
  });
  it("New York opens at 08:00 local: 13:00Z in winter, 12:00Z in summer", () => {
    expect(isSessionOpen(S["new-york"], at("2026-03-06T12:59:00Z"))).toBe(false);
    expect(isSessionOpen(S["new-york"], at("2026-03-06T13:00:00Z"))).toBe(true);
    expect(isSessionOpen(S["new-york"], at("2026-03-09T11:59:00Z"))).toBe(false);
    expect(isSessionOpen(S["new-york"], at("2026-03-09T12:00:00Z"))).toBe(true);
  });
  it("Sydney 07:00 Monday local is still Sunday in London and New York", () => {
    const monSydney = at("2026-01-11T20:00:00Z"); // 07:00 Mon 12 Jan AEDT
    expect(isSessionOpen(S.sydney, monSydney)).toBe(true);
    expect(zonedParts(monSydney, "Europe/London").weekday).toBe(0);
  });
  it("is closed all weekend", () => {
    for (const s of SESSIONS) expect(isSessionOpen(s, at("2026-03-28T12:00:00Z"))).toBe(false); // Saturday
  });
  it("lists who is open", () => {
    // Tue 2026-03-03 14:00Z: London 14:00 open, New York 09:00 open, Tokyo 23:00 closed, Sydney 01:00 closed
    expect(openSessions(at("2026-03-03T14:00:00Z")).map((s) => s.id)).toEqual(["london", "new-york"]);
  });
});

describe("overlaps shift with daylight saving", () => {
  const minutesOpen = (iso: string) => {
    const strip = dayStrip(at(iso), "UTC", 15);
    const lon = overlapWindows(strip).find((o) => o.a === "london" && o.b === "new-york");
    return lon ? (lon.end - lon.start) * 15 : 0;
  };
  it("London and New York overlap 4 hours normally, 5 hours while the US has moved clocks and the UK has not", () => {
    expect(minutesOpen("2026-03-04T12:00:00Z")).toBe(240); // both on winter time
    expect(minutesOpen("2026-03-18T12:00:00Z")).toBe(300); // NY on EDT, London still on GMT
    expect(minutesOpen("2026-04-08T12:00:00Z")).toBe(240); // both on summer time
  });
});

describe("sessionWindow and nextChange", () => {
  it("gives the UTC open and close for the exchange's own day", () => {
    const w = sessionWindow(S.london, at("2026-03-30T12:00:00Z"));
    expect(w.open.toISOString()).toBe("2026-03-30T07:00:00.000Z");
    expect(w.close.toISOString()).toBe("2026-03-30T16:00:00.000Z");
  });
  it("finds the next open across a weekend", () => {
    const n = nextChange(S.london, at("2026-03-27T18:00:00Z")); // Friday evening
    expect(n).not.toBeNull();
    expect(n!.opens).toBe(true);
    expect(n!.at.toISOString()).toBe("2026-03-30T07:00:00.000Z");
  });
  it("finds the next close while open", () => {
    const n = nextChange(S.tokyo, at("2026-03-03T01:00:00Z")); // 10:00 JST
    expect(n!.opens).toBe(false);
    expect(n!.at.toISOString()).toBe("2026-03-03T09:00:00.000Z");
  });
});

describe("helpers", () => {
  it("formats durations and clocks", () => {
    expect(formatDuration(45 * 60000)).toBe("45m");
    expect(formatDuration(192 * 60000)).toBe("3h 12m");
    expect(formatDuration(28 * 3600000)).toBe("1d 4h");
    expect(formatHm(at("2026-03-30T07:05:00Z"), "Europe/London")).toBe("08:05");
  });
  it("finds local midnight", () => {
    expect(localMidnight(at("2026-01-15T12:00:00Z"), "Asia/Tokyo").toISOString()).toBe("2026-01-14T15:00:00.000Z");
  });
  it("turns flags into runs", () => {
    expect(runsOf([false, true, true, false, true])).toEqual([{ start: 1, end: 3 }, { start: 4, end: 5 }]);
    expect(runsOf([true, true])).toEqual([{ start: 0, end: 2 }]);
  });
});

describe("README example", () => {
  it("London and New York are open at 13:30 UTC in June", () => {
    expect(openSessions(new Date("2026-06-10T13:30:00Z")).map((s) => s.id)).toEqual(["london", "new-york"]);
  });
});
