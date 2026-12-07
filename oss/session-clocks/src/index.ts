/**
 * Market session maths. Pure: no imports, no React, no app code.
 * Safe to copy into an MIT package as-is.
 *
 * Session hours are written in the exchange's own local time and checked with Intl and IANA zones,
 * so daylight saving moves them on its own. Sessions are closed on the local Saturday and Sunday.
 * Hours are the usual forex-desk convention, not the official opening hours of any one exchange.
 */

export type SessionId = "sydney" | "tokyo" | "london" | "new-york";

export type Session = {
  id: SessionId;
  name: string;
  /** IANA zone of the session's home city. */
  timeZone: string;
  /** Minutes after local midnight. */
  openMinute: number;
  closeMinute: number;
};

export const SESSIONS: readonly Session[] = [
  { id: "sydney", name: "Sydney", timeZone: "Australia/Sydney", openMinute: 7 * 60, closeMinute: 16 * 60 },
  { id: "tokyo", name: "Tokyo", timeZone: "Asia/Tokyo", openMinute: 9 * 60, closeMinute: 18 * 60 },
  { id: "london", name: "London", timeZone: "Europe/London", openMinute: 8 * 60, closeMinute: 17 * 60 },
  { id: "new-york", name: "New York", timeZone: "America/New_York", openMinute: 8 * 60, closeMinute: 17 * 60 },
];

export type ZonedParts = { year: number; month: number; day: number; hour: number; minute: number; second: number; /** 0 = Sunday */ weekday: number };

const formatters = new Map<string, Intl.DateTimeFormat>();
function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", weekday: "short" });
    formatters.set(timeZone, f);
  }
  return f;
}

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** Wall-clock parts of an instant in a zone. */
export function zonedParts(date: Date, timeZone: string): ZonedParts {
  const out: Record<string, string> = {};
  for (const p of partsFormatter(timeZone).formatToParts(date)) out[p.type] = p.value;
  return {
    year: Number(out.year),
    month: Number(out.month),
    day: Number(out.day),
    hour: Number(out.hour) % 24,
    minute: Number(out.minute),
    second: Number(out.second),
    weekday: WEEKDAYS[out.weekday] ?? 0,
  };
}

/** Minutes the zone is ahead of UTC at this instant. London in summer is 60, New York in winter is -300. */
export function offsetMinutes(date: Date, timeZone: string): number {
  const p = zonedParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
}

/** The instant when the wall clock in `timeZone` reads this date and time. */
export function zonedTimeToDate(year: number, month: number, day: number, minuteOfDay: number, timeZone: string): Date {
  const guess = Date.UTC(year, month - 1, day, 0, minuteOfDay);
  const first = guess - offsetMinutes(new Date(guess), timeZone) * 60000;
  const second = guess - offsetMinutes(new Date(first), timeZone) * 60000;
  return new Date(second);
}

export function isSessionOpen(session: Session, date: Date): boolean {
  const p = zonedParts(date, session.timeZone);
  if (p.weekday === 0 || p.weekday === 6) return false;
  const minute = p.hour * 60 + p.minute;
  return minute >= session.openMinute && minute < session.closeMinute;
}

export function openSessions(date: Date, sessions: readonly Session[] = SESSIONS): Session[] {
  return sessions.filter((s) => isSessionOpen(s, date));
}

/** Open and close of the session on the exchange's local calendar day that `date` falls on. */
export function sessionWindow(session: Session, date: Date): { open: Date; close: Date } {
  const p = zonedParts(date, session.timeZone);
  return {
    open: zonedTimeToDate(p.year, p.month, p.day, session.openMinute, session.timeZone),
    close: zonedTimeToDate(p.year, p.month, p.day, session.closeMinute, session.timeZone),
  };
}

const STEP_MS = 15 * 60_000;
const MINUTE_MS = 60_000;

/** The next time the session flips between open and closed, to the minute. Null if none in the next 8 days. */
export function nextChange(session: Session, now: Date): { opens: boolean; at: Date } | null {
  const origin = Math.floor(now.getTime() / MINUTE_MS) * MINUTE_MS;
  const state = isSessionOpen(session, new Date(origin));
  const limit = 8 * 24 * 4;
  for (let i = 1; i <= limit; i++) {
    if (isSessionOpen(session, new Date(origin + i * STEP_MS)) !== state) {
      const from = origin + (i - 1) * STEP_MS;
      for (let m = 1; m <= 15; m++) {
        if (isSessionOpen(session, new Date(from + m * MINUTE_MS)) !== state) return { opens: !state, at: new Date(from + m * MINUTE_MS) };
      }
    }
  }
  return null;
}

/** "3h 12m", "45m", "2d 4h". */
export function formatDuration(ms: number): string {
  const totalMinutes = Math.max(0, Math.round(ms / MINUTE_MS));
  const d = Math.floor(totalMinutes / 1440);
  const h = Math.floor((totalMinutes % 1440) / 60);
  const m = totalMinutes % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  return `${m}m`;
}

const clockFormatters = new Map<string, Intl.DateTimeFormat>();
/** 24-hour "HH:mm" in a zone. */
export function formatHm(date: Date, timeZone: string): string {
  let f = clockFormatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-GB", { timeZone, hourCycle: "h23", hour: "2-digit", minute: "2-digit" });
    clockFormatters.set(timeZone, f);
  }
  return f.format(date);
}

/** The instant of midnight at the start of the wall-clock day `date` falls on in `timeZone`. */
export function localMidnight(date: Date, timeZone: string): Date {
  const p = zonedParts(date, timeZone);
  return zonedTimeToDate(p.year, p.month, p.day, 0, timeZone);
}

export type DayStrip = {
  dayStart: Date;
  stepMinutes: number;
  slotCount: number;
  /** Per session id, one flag per slot: open or not. */
  open: Record<SessionId, boolean[]>;
  /** How many sessions are open in each slot. */
  count: number[];
};

/** Open/closed flags for a viewer's day, in slots from their local midnight. */
export function dayStrip(date: Date, viewerZone: string, stepMinutes: number = 15, sessions: readonly Session[] = SESSIONS): DayStrip {
  const dayStart = localMidnight(date, viewerZone);
  const slotCount = Math.floor((24 * 60) / stepMinutes);
  const open = {} as Record<SessionId, boolean[]>;
  const count = new Array<number>(slotCount).fill(0);
  for (const s of sessions) {
    const flags: boolean[] = [];
    for (let k = 0; k < slotCount; k++) {
      // Sample the middle of the slot so a boundary on the slot edge counts for the slot it opens.
      const on = isSessionOpen(s, new Date(dayStart.getTime() + k * stepMinutes * MINUTE_MS + 1));
      flags.push(on);
      if (on) count[k]++;
    }
    open[s.id] = flags;
  }
  return { dayStart, stepMinutes, slotCount, open, count };
}

export type SlotRun = { start: number; end: number };

/** Consecutive true slots as [start, end) ranges. */
export function runsOf(flags: readonly boolean[]): SlotRun[] {
  const out: SlotRun[] = [];
  let start = -1;
  for (let k = 0; k <= flags.length; k++) {
    const on = k < flags.length && flags[k];
    if (on && start < 0) start = k;
    if (!on && start >= 0) { out.push({ start, end: k }); start = -1; }
  }
  return out;
}

export type Overlap = { a: SessionId; b: SessionId; start: number; end: number };

/** Every stretch of the day when two named sessions are both open. */
export function overlapWindows(strip: DayStrip, sessions: readonly Session[] = SESSIONS): Overlap[] {
  const out: Overlap[] = [];
  for (let i = 0; i < sessions.length; i++) {
    for (let j = i + 1; j < sessions.length; j++) {
      const a = strip.open[sessions[i].id];
      const b = strip.open[sessions[j].id];
      for (const run of runsOf(a.map((on, k) => on && b[k]))) out.push({ a: sessions[i].id, b: sessions[j].id, start: run.start, end: run.end });
    }
  }
  return out.sort((x, y) => x.start - y.start);
}

/** Wall-clock time of a slot edge in the viewer's zone. */
export function slotTime(strip: DayStrip, slot: number, viewerZone: string): string {
  return formatHm(new Date(strip.dayStart.getTime() + slot * strip.stepMinutes * MINUTE_MS), viewerZone);
}
