import type { Activity } from "@/lib/activity";
import { shortAddress } from "@/lib/address";
import { formatAmount } from "@/lib/amount";
import { privacyCopy } from "../copy";

const copy = privacyCopy.record;

export function publicDetail(entry: Activity): string {
  switch (entry.kind) {
    case "swap":
    case "limit":
    case "plan":
      return copy.swap;
    case "send":
      return copy.send(shortAddress(entry.to));
    case "shield":
    case "unshield":
      return copy.shield(
        formatAmount(entry.amount, entry.tokens[0].decimals),
        entry.tokens[0].symbol
      );
    case "claim":
      return copy.claim(entry.tokens.map((token) => token.symbol).join(", "));
    case "bnb":
      return copy.bnb(formatAmount(entry.amount, 18));
    case "proof":
      return copy.proof(
        formatAmount(entry.threshold, entry.tokens[0].decimals),
        entry.tokens[0].symbol
      );
  }
}
