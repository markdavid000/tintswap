const HOUR = 3_600n;
const DAY = 24n * HOUR;
const MAX_ORDER_SECONDS = 7n * DAY;
const CLOCK_MARGIN = 300n;

export type ExpiryChoice = "1d" | "3d" | "7d";
export type IntervalChoice = "hourly" | "daily" | "weekly";

const EXPIRY_SECONDS: Record<ExpiryChoice, bigint> = {
  "1d": DAY,
  "3d": 3n * DAY,
  "7d": 7n * DAY,
};

export const INTERVAL_SECONDS: Record<IntervalChoice, bigint> = {
  hourly: HOUR,
  daily: DAY,
  weekly: 7n * DAY,
};

const MAX_RUNS = 52;

export function orderExpiry(now: bigint, choice: ExpiryChoice): bigint {
  const wanted = now + EXPIRY_SECONDS[choice];
  const latest = now + MAX_ORDER_SECONDS - CLOCK_MARGIN;
  return wanted < latest ? wanted : latest;
}

export function planEnd(now: bigint, interval: bigint, runs: number): bigint {
  return now + interval * BigInt(runs - 1) + interval / 2n;
}

export function runsLeft(nextRunAt: bigint, endsAt: bigint, interval: bigint): number {
  if (nextRunAt > endsAt) return 0;
  return Number((endsAt - nextRunAt) / interval) + 1;
}

export function planBudget(perBuy: bigint, runs: number): bigint {
  return perBuy * BigInt(runs);
}

export function stepRuns(runs: number | null, step: number): number {
  const next = (runs ?? 0) + step;
  return Math.min(MAX_RUNS, Math.max(1, next));
}

export function parseRuns(text: string): number | null {
  if (!/^\d+$/.test(text)) return null;
  const runs = Number(text);
  return runs >= 1 && runs <= MAX_RUNS ? runs : null;
}
