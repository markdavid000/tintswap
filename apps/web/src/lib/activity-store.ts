import { isAddress, isHash, type Address } from "viem";
import type { AppToken } from "@/config/tokens";
import type { Activity, LimitStep, PlanStep } from "./activity";

const LIMIT_STEPS: readonly LimitStep[] = ["placed", "tried", "cancelled"];
const PLAN_STEPS: readonly PlanStep[] = ["created", "ran", "cancelled"];

function isLimitStep(value: unknown): value is LimitStep {
  return LIMIT_STEPS.some((step) => step === value);
}

function isPlanStep(value: unknown): value is PlanStep {
  return PLAN_STEPS.some((step) => step === value);
}

const LIMIT = 50;

interface Stored {
  kind: Activity["kind"];
  hash: string;
  time: number;
  tokens?: string[];
  hidden?: boolean;
  amount?: string;
  to?: string;
  proofId?: string;
  step?: string;
}

function storageKey(user: Address) {
  return `tintswap:activity:${user.toLowerCase()}`;
}

function toStored(entry: Activity): Stored {
  if (entry.kind === "bnb") {
    return { kind: "bnb", hash: entry.hash, time: entry.time, amount: entry.amount.toString() };
  }
  return {
    kind: entry.kind,
    hash: entry.hash,
    time: entry.time,
    tokens: entry.tokens.map((token) => token.key),
    ...(entry.kind === "claim" ? { hidden: entry.hidden } : {}),
    ...(entry.kind === "shield" || entry.kind === "unshield" || entry.kind === "send"
      ? { amount: entry.amount.toString() }
      : {}),
    ...(entry.kind === "send" ? { to: entry.to } : {}),
    ...(entry.kind === "proof"
      ? { amount: entry.threshold.toString(), proofId: entry.proofId.toString() }
      : {}),
    ...(entry.kind === "limit" || entry.kind === "plan" ? { step: entry.step } : {}),
  };
}

function fromStored(value: unknown, tokens: readonly AppToken[]): Activity | null {
  if (typeof value !== "object" || value === null) return null;
  const item = value as Partial<Stored>;
  if (typeof item.hash !== "string" || !isHash(item.hash) || typeof item.time !== "number") {
    return null;
  }
  if (item.kind === "bnb") {
    return typeof item.amount === "string" && /^\d+$/.test(item.amount)
      ? { kind: "bnb", hash: item.hash, time: item.time, amount: BigInt(item.amount) }
      : null;
  }
  const found = (item.tokens ?? []).flatMap((key) => tokens.filter((token) => token.key === key));
  if (found.length === 0 || found.length !== item.tokens?.length) return null;
  if (item.kind === "swap" && found.length === 2) {
    return { kind: "swap", hash: item.hash, time: item.time, tokens: [found[0], found[1]] };
  }
  if (item.kind === "limit" && found.length === 2 && isLimitStep(item.step)) {
    const pair: [AppToken, AppToken] = [found[0], found[1]];
    return { kind: "limit", step: item.step, hash: item.hash, time: item.time, tokens: pair };
  }
  if (item.kind === "plan" && found.length === 2 && isPlanStep(item.step)) {
    const pair: [AppToken, AppToken] = [found[0], found[1]];
    return { kind: "plan", step: item.step, hash: item.hash, time: item.time, tokens: pair };
  }
  if (
    (item.kind === "shield" || item.kind === "unshield") &&
    found.length === 1 &&
    typeof item.amount === "string" &&
    /^\d+$/.test(item.amount)
  ) {
    const moved = { hash: item.hash, time: item.time, amount: BigInt(item.amount) };
    return item.kind === "shield"
      ? { kind: "shield", ...moved, tokens: [found[0]] }
      : { kind: "unshield", ...moved, tokens: [found[0]] };
  }
  if (
    item.kind === "send" &&
    found.length === 1 &&
    typeof item.amount === "string" &&
    /^\d+$/.test(item.amount) &&
    typeof item.to === "string" &&
    isAddress(item.to)
  ) {
    return {
      kind: "send",
      hash: item.hash,
      time: item.time,
      tokens: [found[0]],
      amount: BigInt(item.amount),
      to: item.to,
    };
  }
  if (
    item.kind === "proof" &&
    found.length === 1 &&
    typeof item.amount === "string" &&
    /^\d+$/.test(item.amount) &&
    typeof item.proofId === "string" &&
    /^\d+$/.test(item.proofId)
  ) {
    return {
      kind: "proof",
      hash: item.hash,
      time: item.time,
      tokens: [found[0]],
      threshold: BigInt(item.amount),
      proofId: BigInt(item.proofId),
    };
  }
  if (item.kind === "claim" && typeof item.hidden === "boolean") {
    return { kind: "claim", hash: item.hash, time: item.time, hidden: item.hidden, tokens: found };
  }
  return null;
}

export function loadActivity(user: Address, tokens: readonly AppToken[]): Activity[] {
  const raw = window.localStorage.getItem(storageKey(user));
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  return parsed.flatMap((item) => {
    const entry = fromStored(item, tokens);
    return entry ? [entry] : [];
  });
}

export function mergeActivity(...lists: Activity[][]): Activity[] {
  const seen = new Map<string, Activity>();
  for (const entry of lists.flat()) {
    const key = `${entry.kind}:${entry.hash}`;
    if (!seen.has(key)) seen.set(key, entry);
  }
  return [...seen.values()].sort((a, b) => b.time - a.time);
}

export function saveActivity(user: Address, entry: Activity, tokens: readonly AppToken[]) {
  const next = mergeActivity([entry], loadActivity(user, tokens)).slice(0, LIMIT);
  window.localStorage.setItem(storageKey(user), JSON.stringify(next.map(toStored)));
}
