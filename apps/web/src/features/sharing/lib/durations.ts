export type ShareDuration = "day" | "month" | "year";

const DAY_MS = 86_400_000;

export const SHARE_DURATIONS: readonly ShareDuration[] = ["day", "month", "year"];

const LENGTH_MS: Record<ShareDuration, number> = {
  day: DAY_MS,
  month: 30 * DAY_MS,
  year: 365 * DAY_MS,
};

export function shareEndDate(duration: ShareDuration, now: number): Date {
  return new Date(now + LENGTH_MS[duration]);
}

const FOREVER = 2n ** 64n - 1n;

export type AccessEnd = { kind: "none" } | { kind: "forever" } | { kind: "at"; date: Date };

export function accessEnd(expiry: bigint): AccessEnd {
  if (expiry === 0n) return { kind: "none" };
  if (expiry === FOREVER) return { kind: "forever" };
  return { kind: "at", date: new Date(Number(expiry) * 1000) };
}

export function formatEnd(date: Date): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
    date
  );
}
