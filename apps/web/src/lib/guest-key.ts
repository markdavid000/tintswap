import type { Hex } from "viem";
import { generatePrivateKey } from "viem/accounts";

export const GUEST_STORAGE_KEY = "tintswap:guest";

const KEY_PATTERN = /^0x[0-9a-f]{64}$/;

function isGuestKey(value: string | null): value is Hex {
  return value !== null && KEY_PATTERN.test(value);
}

export function readGuestKey(): Hex | null {
  const stored = window.localStorage.getItem(GUEST_STORAGE_KEY);
  return isGuestKey(stored) ? stored : null;
}

export function hasGuestKey() {
  return readGuestKey() !== null;
}

export function loadOrCreateGuestKey(): Hex {
  const stored = readGuestKey();
  if (stored) return stored;
  const created = generatePrivateKey();
  window.localStorage.setItem(GUEST_STORAGE_KEY, created);
  return created;
}

export function forgetGuestKey() {
  window.localStorage.removeItem(GUEST_STORAGE_KEY);
}
