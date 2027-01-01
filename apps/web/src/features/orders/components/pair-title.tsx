import { EyeClosedIcon } from "@/components/ui/icons";
import type { AppToken } from "@/config/tokens";
import type { Direction } from "../types";
import { ordersCopy } from "../copy";
import { PairIcons } from "./pair-icons";

interface PairTitleProps {
  tokenA: AppToken;
  tokenB: AppToken;
  direction: Direction | null;
  meta: string;
}

export function PairTitle({ tokenA, tokenB, direction, meta }: PairTitleProps) {
  return (
    <>
      <PairIcons first={direction?.sell ?? tokenA} second={direction?.buy ?? tokenB} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">
          {direction
            ? ordersCopy.direction(direction.sell.symbol, direction.buy.symbol)
            : ordersCopy.pair(tokenA.symbol, tokenB.symbol)}
        </p>
        <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
          {!direction && (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-3 px-2 py-0.5 text-xs font-semibold text-foreground">
              <EyeClosedIcon aria-hidden className="icon-tinted size-3" />
              {ordersCopy.hiddenDirection}
            </span>
          )}
          <span>{meta}</span>
        </p>
      </div>
    </>
  );
}
