import { cn } from "cn";
import { ChainTokenIcon } from "@/components/shared/chain-token-icon";
import { sharedCopy } from "@/components/shared/copy";
import { ChevronDownIcon } from "@/components/ui/icons";
import type { AppToken } from "@/config/tokens";

interface TokenButtonProps {
  token: AppToken | null;
  label: string;
  onPick: () => void;
  small?: boolean;
}

export function TokenButton({ token, label, onPick, small = false }: TokenButtonProps) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-label={label}
      className={cn(
        "inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full pr-3 font-semibold transition-colors focus-visible:ring-4 focus-visible:ring-accent/25 focus-visible:outline-none",
        small ? "h-8 gap-1.5 pr-2.5" : "h-10",
        token
          ? "border border-border bg-surface pl-1 text-foreground shadow-panel hover:bg-surface-2"
          : "bg-accent pl-4 text-accent-foreground hover:bg-accent-hover"
      )}
    >
      {token && <ChainTokenIcon token={token} size={small ? 20 : 24} />}
      <span className={small ? "text-base" : "text-lg"}>
        {token ? token.symbol : sharedCopy.selectToken}
      </span>
      <ChevronDownIcon className="size-4" />
    </button>
  );
}
