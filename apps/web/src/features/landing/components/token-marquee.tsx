import { TokenIcon } from "@/components/shared/token-icon";
import type { AppToken } from "@/config/tokens";

interface TokenMarqueeProps {
  tokens: readonly AppToken[];
}

export function TokenMarquee({ tokens }: TokenMarqueeProps) {
  const rows = [false, true] as const;
  return (
    <div className="group/marquee w-full overflow-hidden mask-x-from-85% mask-x-to-100% py-2">
      <div className="flex w-max animate-marquee group-hover/marquee:[animation-play-state:paused]">
        {rows.map((copy) => (
          <ul
            key={String(copy)}
            aria-hidden={copy}
            className="flex shrink-0 items-center gap-4 pr-4"
          >
            {tokens.map((token) => (
              <li
                key={token.key}
                className="flex items-center gap-2 rounded-full bg-surface-2 py-1.5 pr-4 pl-1.5 shadow-tile transition duration-300 ease-(--ease-out-soft) hover:-translate-y-1"
              >
                <TokenIcon token={token} size={32} badge={false} />
                <span className="font-semibold text-foreground">{token.symbol}</span>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
