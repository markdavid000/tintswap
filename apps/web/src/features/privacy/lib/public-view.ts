import type { Activity } from "@/lib/activity";
import { shortAddress } from "@/lib/address";
import { formatAmount, formatCompact } from "@/lib/amount";
import { privacyCopy } from "../copy";

const copy = privacyCopy.activity;

export interface PublicView {
  hidden: boolean;
  label: string;
  full: string;
  note: string | null;
}

function shown(label: string, full: string, hidden: boolean, note: string | null = null) {
  return { hidden, label, full, note };
}

export function publicView(entry: Activity): PublicView {
  switch (entry.kind) {
    case "swap":
    case "limit":
    case "plan":
      return shown(copy.amountsHidden, copy.amountsHidden, true);
    case "send":
      return shown(copy.amountHidden, copy.amountHidden, true, copy.sentTo(shortAddress(entry.to)));
    case "shield":
    case "unshield": {
      const [token] = entry.tokens;
      return shown(
        `${formatCompact(entry.amount, token.decimals)} ${token.symbol}`,
        `${formatAmount(entry.amount, token.decimals)} ${token.symbol}`,
        false
      );
    }
    case "claim":
      return shown(
        copy.fixedAmounts,
        copy.fixedAmounts,
        false,
        entry.tokens.map((token) => token.symbol).join(", ")
      );
    case "bnb":
      return shown(
        `${formatCompact(entry.amount, 18)} tBNB`,
        `${formatAmount(entry.amount, 18)} tBNB`,
        false
      );
    case "proof": {
      const [token] = entry.tokens;
      return shown(
        copy.balanceHidden,
        copy.balanceHidden,
        true,
        copy.asked(formatCompact(entry.threshold, token.decimals), token.symbol)
      );
    }
  }
}
