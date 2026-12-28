"use client";

import { useSyncExternalStore } from "react";

const CHANGE_EVENT = "tintswap-preference-change";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export function usePreference<T extends string>(
  key: string,
  fallback: T,
  isValid: (value: string | null) => value is T
) {
  const value = useSyncExternalStore(
    subscribe,
    () => {
      const stored = window.localStorage.getItem(key);
      return isValid(stored) ? stored : fallback;
    },
    () => fallback
  );

  function setValue(next: T) {
    window.localStorage.setItem(key, next);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }

  return [value, setValue] as const;
}
