import Image from "next/image";
import type { AppToken } from "@/config/tokens";
import { TokenIcon } from "./token-icon";

const CHAIN_ICON = "/tokens/bnb.svg";

export function ChainTokenIcon({ token, size = 24 }: { token: AppToken; size?: number }) {
  const badge = Math.round(size * 0.46);
  return (
    <span className="relative inline-flex shrink-0 rounded-full border border-dashed border-faint-foreground/70 p-[2px]">
      <TokenIcon token={token} size={size} badge={false} className="shadow-none ring-0" />
      <Image
        unoptimized
        src={CHAIN_ICON}
        alt=""
        width={badge}
        height={badge}
        className="absolute -right-1 -bottom-1 rounded-[5px] bg-surface p-px ring-2 ring-surface"
      />
    </span>
  );
}
