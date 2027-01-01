"use client";

import { useSyncExternalStore } from "react";

const TICK_MS = 30_000;

function secondsNow(): bigint {
  return BigInt(Math.floor(Date.now() / 1000));
}

let now = secondsNow();

function subscribe(onChange: () => void) {
  now = secondsNow();
  const timer = window.setInterval(() => {
    now = secondsNow();
    onChange();
  }, TICK_MS);
  return () => window.clearInterval(timer);
}

export function useNow(): bigint {
  return useSyncExternalStore(
    subscribe,
    () => now,
    () => 0n
  );
}
