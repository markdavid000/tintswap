import { cn } from "cn";
import { ChainTokenIcon } from "@/components/shared/chain-token-icon";
import { sharedCopy } from "@/components/shared/copy";
import { ChevronDownIcon } from "@/components/ui/icons";
import type { AppToken } from "@/config/tokens";

interface TokenButtonProps {
  token: AppToken | null;
  label: string;
  onPick: () => void;
}

export function TokenButton({ token, label, onPick }: TokenButtonProps) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-label={label}
      className={cn(
        "inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full pr-3 font-semibold transition-colors focus-visible:ring-4 focus-visible:ring-accent/25 focus-visible:outline-none",
        token
          ? "border border-border bg-surface pl-1 shadow-panel hover:bg-surface-2"
          : "bg-accent pl-4 text-accent-foreground hover:bg-accent-hover"
      )}
    >
      {token && <ChainTokenIcon token={token} />}
      <span className="text-lg">{token ? token.symbol : sharedCopy.selectToken}</span>
      <ChevronDownIcon className="size-4" />
    </button>
  );
}
