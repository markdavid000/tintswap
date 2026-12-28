import { cn } from "cn";
import Image from "next/image";
import type { AppToken } from "@/config/tokens";

interface TokenIconProps {
  token: AppToken;
  size?: number;
  className?: string;
}

export function TokenIcon({ token, size = 28, className }: TokenIconProps) {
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
