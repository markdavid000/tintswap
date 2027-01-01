import { cn } from "cn";
import { SwitchIcon } from "@/components/ui/icons";
import type { AppToken } from "@/config/tokens";
import { ordersCopy } from "../copy";
import { TokenButton } from "./token-button";

const copy = ordersCopy.limit;
const SHIFTS = [1, 5, 10] as const;

interface PricePanelProps {
  base: AppToken | null;
  quote: AppToken | null;
  inverted: boolean;
  text: string;
  shift: number | null;
  hasMarket: boolean;
  onType: (text: string) => void;
  onShift: (percent: number) => void;
  onFlip: () => void;
  onPickBase: () => void;
  onPickQuote: () => void;
}

export function PricePanel(props: PricePanelProps) {
  const { base, quote, inverted } = props;
  const shifts = [0, ...SHIFTS.map((percent) => (inverted ? -percent : percent))];
  return (
    <div className="flex flex-col gap-2 rounded-[20px] border border-border bg-surface p-4 transition-colors focus-within:border-foreground/15">
      <div className="flex h-8 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-sm font-semibold text-muted-foreground">
          <span>{copy.when}</span>
          <TokenButton
            small
            token={base}
            label={inverted ? copy.pickBuy : copy.pickSell}
            onPick={props.onPickBase}
          />
          <span>{copy.worth}</span>
        </div>
        <button
          type="button"
          aria-label={copy.flipPrice}
          onClick={props.onFlip}
          className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-[rotate,background-color,color] duration-300 ease-(--ease-out-soft) hover:rotate-180 hover:bg-surface-2 hover:text-foreground focus-visible:ring-4 focus-visible:ring-accent/25 focus-visible:outline-none motion-reduce:transition-none motion-reduce:hover:rotate-0"
        >
          <SwitchIcon className="icon-tinted size-[18px]" />
        </button>
      </div>
      <div className="flex items-center gap-3">
        <input
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          placeholder="0"
          aria-label={copy.priceInput(base?.symbol ?? "", quote?.symbol ?? "")}
          value={props.text}
          onChange={(event) => props.onType(event.target.value.replace(",", "."))}
          className="min-w-0 flex-1 bg-transparent text-4xl font-normal outline-none placeholder:text-faint-foreground"
        />
        <TokenButton
          token={quote}
          label={inverted ? copy.pickSell : copy.pickBuy}
          onPick={props.onPickQuote}
        />
      </div>
      <div role="group" aria-label={copy.shifts} className="flex h-7 items-center gap-1.5">
        {shifts.map((percent) => (
          <button
            key={percent}
            type="button"
            aria-pressed={props.shift === percent}
            disabled={!props.hasMarket}
            onClick={() => props.onShift(percent)}
            className={cn(
              "h-7 cursor-pointer rounded-full border px-3 text-sm font-semibold transition-colors duration-200 focus-visible:ring-4 focus-visible:ring-accent/25 focus-visible:outline-none disabled:cursor-default disabled:opacity-50",
              props.shift === percent
                ? "border-foreground/20 bg-surface-3 text-foreground"
                : "border-border bg-surface text-muted-foreground hover:bg-surface-2 hover:text-foreground"
            )}
          >
            {percent === 0 ? copy.market : copy.shift(percent)}
          </button>
        ))}
      </div>
    </div>
  );
}
