import { type Address, getAddress, isAddress, isAddressEqual } from "viem";

const SEPARATOR = ",";

export function sharedListKey(owner: Address) {
  return `tintswap:sharing:${owner.toLowerCase()}`;
}

export function parseSharedList(stored: string | null): Address[] {
  if (!stored) return [];
  return stored
    .split(SEPARATOR)
    .filter((entry) => isAddress(entry, { strict: false }))
    .map((entry) => getAddress(entry));
}

export function withAddress(list: readonly Address[], address: Address): string {
  const kept = list.filter((entry) => !isAddressEqual(entry, address));
  return [getAddress(address), ...kept].join(SEPARATOR);
}

export function withoutAddress(list: readonly Address[], address: Address): string {
  return list.filter((entry) => !isAddressEqual(entry, address)).join(SEPARATOR);
}
