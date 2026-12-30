import { TokenIcon } from "@/components/shared/token-icon";
import type { AppToken } from "@/config/tokens";

export function PairIcons({ sell, buy }: { sell: AppToken; buy: AppToken }) {
  return (
    <span className="relative flex h-9 w-11 shrink-0 items-center">
      <TokenIcon token={sell} size={28} />
      <TokenIcon token={buy} size={28} className="absolute right-0 bottom-0 ring-2 ring-surface" />
    </span>
  );
}
