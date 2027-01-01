import { TokenIcon } from "@/components/shared/token-icon";
import type { AppToken } from "@/config/tokens";

export function PairIcons({ first, second }: { first: AppToken; second: AppToken }) {
  return (
    <span className="relative flex h-9 w-11 shrink-0 items-center">
      <TokenIcon token={first} size={28} />
      <TokenIcon
        token={second}
        size={28}
        className="absolute right-0 bottom-0 ring-2 ring-surface"
      />
    </span>
  );
}
