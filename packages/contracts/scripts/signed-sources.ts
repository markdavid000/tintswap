import { SIGNED_MAX_AGE, type PriceSource } from "../config/tokens.js";

type Address = `0x${string}`;

export const SIGNED_KIND = 3;

export interface CurrentSource {
  kind: number;
  maxAge: bigint;
  feedId: number;
  spreadBps: number;
  maxMoveBps: number;
  maxSourceAge: number;
}

export interface SignedSourceChange {
  key: string;
  reason: string;
  args: readonly [Address, number, bigint, number, number, number];
}

export async function signedSourceChanges(
  tokens: readonly { key: string; price: PriceSource }[],
  deployed: Record<string, { confidential: Address } | undefined>,
  read: (token: Address) => Promise<CurrentSource>
): Promise<SignedSourceChange[]> {
  const changes: SignedSourceChange[] = [];
  for (const token of tokens) {
    const price = token.price;
    const record = deployed[token.key];
    if (price.kind !== "signed" || !record) continue;
    const current = await read(record.confidential);
    const same =
      current.kind === SIGNED_KIND &&
      current.maxAge === SIGNED_MAX_AGE &&
      current.feedId === price.feedId &&
      current.spreadBps === price.spreadBps &&
      current.maxMoveBps === price.maxMoveBps &&
      current.maxSourceAge === price.maxSourceAge;
    if (same) continue;
    changes.push({
      key: token.key,
      reason: current.kind === SIGNED_KIND ? "settings changed" : "was not signed",
      args: [
        record.confidential,
        price.feedId,
        SIGNED_MAX_AGE,
        price.spreadBps,
        price.maxMoveBps,
        price.maxSourceAge,
      ],
    });
  }
  return changes;
}
