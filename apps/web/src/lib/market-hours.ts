import type { Market } from "@tintswap/contracts";

interface NewYorkTime {
  year: number;
  month: number;
  day: number;
  weekday: number;
  minutes: number;
}

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

const NEW_YORK = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  weekday: "short",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});

function newYorkTime(at: Date): NewYorkTime {
  const parts = Object.fromEntries(
    NEW_YORK.formatToParts(at).map((part) => [part.type, part.value])
  );
  const weekday = WEEKDAYS[parts.weekday ?? ""];
  if (weekday === undefined) throw new Error(`Unknown weekday ${parts.weekday}.`);
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    weekday,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

function weekdayOf(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function nthWeekday(year: number, month: number, weekday: number, nth: number): number {
  const first = weekdayOf(year, month, 1);
  return 1 + ((weekday - first + 7) % 7) + (nth - 1) * 7;
}

function lastWeekday(year: number, month: number, weekday: number): number {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return last - ((weekdayOf(year, month, last) - weekday + 7) % 7);
}

function easter(year: number): [number, number] {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return [month, day];
}

function key(year: number, month: number, day: number): string {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toISOString().slice(0, 10);
}

function observed(year: number, month: number, day: number): string {
  const weekday = weekdayOf(year, month, day);
  if (weekday === 6) return key(year, month, day - 1);
  if (weekday === 0) return key(year, month, day + 1);
  return key(year, month, day);
}

export function nyseHolidays(year: number): ReadonlySet<string> {
  const [easterMonth, easterDay] = easter(year);
  const newYear = weekdayOf(year, 1, 1) === 6 ? [] : [observed(year, 1, 1)];
  return new Set([
    ...newYear,
    key(year, 1, nthWeekday(year, 1, 1, 3)),
    key(year, 2, nthWeekday(year, 2, 1, 3)),
    key(year, easterMonth, easterDay - 2),
    key(year, 5, lastWeekday(year, 5, 1)),
    observed(year, 6, 19),
    observed(year, 7, 4),
    key(year, 9, nthWeekday(year, 9, 1, 1)),
    key(year, 11, nthWeekday(year, 11, 4, 4)),
    observed(year, 12, 25),
  ]);
}

const OPEN_MINUTE = 9 * 60 + 30;
const CLOSE_MINUTE = 16 * 60;
const WEEK_EDGE_MINUTE = 17 * 60;

export function isMarketOpen(market: Market, at: Date): boolean {
  if (market === "crypto") return true;
  const time = newYorkTime(at);
  if (market === "nyse") {
    if (time.weekday === 0 || time.weekday === 6) return false;
    if (nyseHolidays(time.year).has(key(time.year, time.month, time.day))) return false;
    return time.minutes >= OPEN_MINUTE && time.minutes < CLOSE_MINUTE;
  }
  if (time.weekday === 6) return false;
  if (time.weekday === 0) return time.minutes >= WEEK_EDGE_MINUTE;
  if (time.weekday === 5) return time.minutes < WEEK_EDGE_MINUTE;
  return true;
}
