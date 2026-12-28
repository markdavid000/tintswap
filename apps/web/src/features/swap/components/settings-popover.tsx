"use client";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { SettingsIcon } from "@/components/ui/icons";
import { DEFAULT_SLIPPAGE_BPS, type SwapFormAction } from "../lib/swap-form";
import { swapCopy } from "../copy";

interface SettingsPopoverProps {
  slippageBps: bigint;
  deadlineMinutes: number;
  dispatch: (action: SwapFormAction) => void;
}

function percentText(bps: bigint) {
  return (Number(bps) / 100).toString();
}

export function SettingsPopover({ slippageBps, deadlineMinutes, dispatch }: SettingsPopoverProps) {
  const auto = slippageBps === DEFAULT_SLIPPAGE_BPS;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="group/gear" aria-label={swapCopy.settings}>
          <SettingsIcon className="icon-tinted transition-transform duration-500 ease-(--ease-out-soft) group-hover/gear:rotate-90" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="flex w-80 flex-col gap-5">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold">{swapCopy.maxSlippage}</span>
            <div className="flex items-center gap-1 rounded-full bg-surface-2 p-1">
              <Button
                size="chip"
                variant={auto ? "primary" : "ghost"}
                onClick={() => dispatch({ type: "slippage", bps: DEFAULT_SLIPPAGE_BPS })}
              >
                {swapCopy.auto}
              </Button>
              <input
                inputMode="decimal"
                aria-label={swapCopy.maxSlippage}
                defaultValue={percentText(slippageBps)}
                key={slippageBps.toString()}
                onBlur={(event) => {
                  const value = Number(event.target.value);
                  if (Number.isFinite(value))
                    dispatch({ type: "slippage", bps: BigInt(Math.round(value * 100)) });
                }}
                className="h-7 w-14 rounded-full bg-transparent text-right outline-none"
              />
              <span className="pr-2 text-muted-foreground">{swapCopy.percent}</span>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">{swapCopy.maxSlippageHelp}</p>
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold">{swapCopy.deadline}</span>
            <div className="flex items-center gap-1 rounded-full bg-surface-2 py-1 pr-3 pl-1">
              <input
                inputMode="numeric"
                aria-label={swapCopy.deadline}
                defaultValue={deadlineMinutes}
                key={deadlineMinutes}
                onBlur={(event) =>
                  dispatch({ type: "deadline", minutes: Number(event.target.value) })
                }
                className="h-7 w-14 rounded-full bg-transparent text-right outline-none"
              />
              <span className="text-muted-foreground">{swapCopy.minutes}</span>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">{swapCopy.deadlineHelp}</p>
        </div>
      </PopoverContent>
    </Popover>
  );
}
