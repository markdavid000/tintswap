import { cn } from "cn";
import Image from "next/image";
import type { AppToken } from "@/config/tokens";

interface TokenIconProps {
  token: AppToken;
  size?: number;
  className?: string;
  badge?: boolean;
}

const BADGE_ICON = "/tokens/bnb.svg";

export function TokenIcon({ token, size = 28, className, badge = true }: TokenIconProps) {
  if (!badge || token.pool !== "bnb-chain")
    return <TokenFace token={token} size={size} className={className} />;
  const badgeSize = Math.max(10, Math.round(size * 0.42));
  return (
    <span data-badge="bnb-chain" className="relative inline-flex shrink-0">
      <TokenFace token={token} size={size} className={className} />
      <Image
        unoptimized
        src={BADGE_ICON}
        alt=""
        width={badgeSize}
        height={badgeSize}
        className="absolute -right-0.5 -bottom-0.5 rounded-full bg-surface ring-2 ring-surface"
      />
    </span>
  );
}

interface TokenFaceProps {
  token: AppToken;
  size: number;
  className?: string;
}

function TokenFace({ token, size, className }: TokenFaceProps) {
  if (token.icon) {
    return (
      <Image
        unoptimized
        src={token.icon}
        alt=""
        width={size}
        height={size}
        className={cn("shrink-0 rounded-full shadow-token ring-1 ring-black/5", className)}
      />
    );
  }
  return (
    <span
      aria-hidden
      style={{
        width: size,
        height: size,
        fontSize: size * (token.symbol.length > 3 ? 0.26 : 0.32),
      }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-linear-to-br from-accent-soft to-tint-soft font-heading font-semibold text-tint shadow-token ring-1 ring-black/5",
        className
      )}
    >
      {token.symbol.slice(0, 4)}
    </span>
  );
}
