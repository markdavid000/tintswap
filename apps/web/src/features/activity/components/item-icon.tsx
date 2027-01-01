import { cn } from "cn";
import Image from "next/image";
import { TokenIcon } from "@/components/shared/token-icon";
import type { ItemView } from "../lib/describe";

interface ItemTokensProps {
  view: ItemView;
  size?: number;
  className?: string;
}

export function ItemTokens({ view, size = 28, className }: ItemTokensProps) {
  if (view.coin) {
    return (
      <Image
        unoptimized
        src="/tokens/bnb.svg"
        alt=""
        width={size}
        height={size}
        className={cn("shrink-0 rounded-full", className)}
      />
    );
  }
  const shown = view.tokens.slice(0, 2);
  if (shown.length === 0) return null;
  return (
    <span className={cn("flex shrink-0 -space-x-2", className)}>
      {shown.map((token) => (
        <TokenIcon key={token.key} token={token} size={size} className="ring-2 ring-surface" />
      ))}
    </span>
  );
}
