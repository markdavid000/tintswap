import type { ActivityItem } from "../types";
import type { ItemView } from "./describe";

export const TYPE_FILTERS = [
  "all",
  "swap",
  "send",
  "received",
  "shield",
  "claim",
  "other",
] as const;
export const TIME_FILTERS = ["all", "today", "week", "month"] as const;

export type TypeFilter = (typeof TYPE_FILTERS)[number];
export type TimeFilter = (typeof TIME_FILTERS)[number];

function itemType(item: ActivityItem): Exclude<TypeFilter, "all"> {
  if (item.source === "wallet") {
    if (item.kind === "sent") return "send";
    if (item.kind === "received") return "received";
    return "other";
  }
  switch (item.entry.kind) {
    case "swap":
      return "swap";
    case "send":
      return "send";
    case "shield":
    case "unshield":
      return "shield";
    case "claim":
    case "bnb":
      return "claim";
    case "limit":
    case "plan":
      return "swap";
    case "proof":
      return "other";
  }
}

export function matchesType(item: ActivityItem, filter: TypeFilter) {
  return filter === "all" || itemType(item) === filter;
}

function startOfDay(seconds: number) {
  const date = new Date(seconds * 1000);
  date.setHours(0, 0, 0, 0);
  return Math.floor(date.getTime() / 1000);
}

function startOfMonth(seconds: number) {
  const date = new Date(seconds * 1000);
  date.setHours(0, 0, 0, 0);
  date.setDate(1);
  return Math.floor(date.getTime() / 1000);
}

export function matchesTime(item: ActivityItem, filter: TimeFilter, now: number) {
  switch (filter) {
    case "all":
      return true;
    case "today":
      return item.time >= startOfDay(now);
    case "week": {
      const date = new Date(startOfDay(now) * 1000);
      date.setDate(date.getDate() - 6);
      return item.time >= Math.floor(date.getTime() / 1000);
    }
    case "month":
      return item.time >= startOfMonth(now);
  }
}

export function matchesSearch(view: ItemView, query: string) {
  const needle = query.trim().toLowerCase();
  if (needle === "") return true;
  return [...view.symbols, ...view.addresses].some((text) => text.toLowerCase().includes(needle));
}
