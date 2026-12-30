import type { Activity } from "@/lib/activity";

export type ActivityFilter = "all" | "swap" | "send" | "shield" | "claim";

export function matchesFilter(entry: Activity, filter: ActivityFilter) {
  if (filter === "all") return true;
  if (filter === "shield") return entry.kind === "shield" || entry.kind === "unshield";
  if (filter === "claim") return entry.kind === "claim" || entry.kind === "bnb";
  return entry.kind === filter;
}

function dayKey(seconds: number) {
  const date = new Date(seconds * 1000);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export interface ActivityDay {
  key: string;
  time: number;
  entries: Activity[];
}

export function groupByDay(entries: readonly Activity[]): ActivityDay[] {
  const days: ActivityDay[] = [];
  for (const entry of [...entries].sort((a, b) => b.time - a.time)) {
    const key = dayKey(entry.time);
    const last = days.at(-1);
    if (last && last.key === key) last.entries.push(entry);
    else days.push({ key, time: entry.time, entries: [entry] });
  }
  return days;
}

export function dayLabel(
  seconds: number,
  now: number,
  words: { today: string; yesterday: string }
) {
  if (dayKey(seconds) === dayKey(now)) return words.today;
  if (dayKey(seconds) === dayKey(now - 86_400)) return words.yesterday;
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(seconds * 1000);
}
