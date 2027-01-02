import { type Address, concat, encodeAbiParameters, type Hex } from "viem";

const PRICE_UPDATE_MAGIC = "0x54494e54";

export const priceBatchTypes = {
  PriceBatch: [
    { name: "publishTime", type: "uint64" },
    { name: "entries", type: "Entry[]" },
  ],
  Entry: [
    { name: "feedId", type: "uint32" },
    { name: "price", type: "int64" },
    { name: "sourceTime", type: "uint64" },
  ],
} as const;

export interface SignedEntry {
  feedId: number;
  price: bigint;
  sourceTime: bigint;
}

export function priceDomain(chainId: number, verifyingContract: Address) {
  return { name: "TintPrices", version: "1", chainId, verifyingContract } as const;
}

export function encodePriceUpdate(
  publishTime: bigint,
  entries: readonly SignedEntry[],
  signature: Hex
): Hex {
  return concat([
    PRICE_UPDATE_MAGIC,
    encodeAbiParameters(
      [
        { type: "uint64" },
        {
          type: "tuple[]",
          components: [
            { name: "feedId", type: "uint32" },
            { name: "price", type: "int64" },
            { name: "sourceTime", type: "uint64" },
          ],
        },
        { type: "bytes" },
      ],
      [publishTime, entries, signature]
    ),
  ]);
}
