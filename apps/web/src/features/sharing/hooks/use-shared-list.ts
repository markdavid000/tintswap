"use client";

import { useSyncExternalStore } from "react";
import type { Address } from "viem";
import { parseSharedList, sharedListKey, withAddress, withoutAddress } from "../lib/shared-store";

const CHANGE_EVENT = "tintswap-sharing-change";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export function useSharedList(owner: Address | null) {
  const stored = useSyncExternalStore(
    subscribe,
    () => (owner ? window.localStorage.getItem(sharedListKey(owner)) : null),
    () => null
  );
  const list = parseSharedList(stored);

  function save(next: string) {
    if (!owner) return;
    window.localStorage.setItem(sharedListKey(owner), next);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }

  return {
    list,
    add: (address: Address) => save(withAddress(list, address)),
    remove: (address: Address) => save(withoutAddress(list, address)),
  };
}
