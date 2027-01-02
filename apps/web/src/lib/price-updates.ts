import type { Hex } from "viem";
import type { AppToken } from "@/config/tokens";

function readUpdates(body: unknown): Hex[] {
  if (typeof body !== "object" || body === null || !("updates" in body)) {
    throw new Error("The price service sent no updates.");
  }
  const updates = body.updates;
  if (!Array.isArray(updates) || !updates.every((item) => /^0x[0-9a-f]*$/i.test(String(item)))) {
    throw new Error("The price service sent unreadable updates.");
  }
  return updates.map((item) => item as Hex);
}

export async function freshUpdates(tokens: readonly AppToken[]): Promise<Hex[]> {
  const ids = [
    ...new Set(
      tokens.flatMap((token) => (token.price.kind === "signed" ? [token.price.feedId] : []))
    ),
  ];
  if (ids.length === 0) return [];
  const response = await fetch(`/api/prices?ids=${ids.join(",")}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`Prices answered ${response.status}.`);
  return readUpdates(await response.json());
}
