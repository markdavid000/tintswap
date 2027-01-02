"use client";

import { cn } from "cn";
import { useState } from "react";
import { StepByStep } from "@/components/shared/step-by-step";
import { Tint } from "@/components/shared/tint";
import { TokenIcon } from "@/components/shared/token-icon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { AppToken } from "@/config/tokens";
import { formatAmount } from "@/lib/amount";
import type { SwapOutcome } from "../hooks/use-swap";
import type { SwapResult } from "../hooks/use-swap-result";
import type { SwapRate, SwapSide } from "../hooks/use-swap-card";
import { swapCopy } from "../copy";
import { SwapResultView } from "./swap-result-view";

type View = "mine" | "public";

interface ReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sell: SwapSide;
  buy: SwapSide;
  minimum: bigint | null;
  rate: SwapRate | null;
  address: string | null;
  onConfirm: () => void;
  onConfirmSteps: (() => void) | null;
  swapping: boolean;
  swappingLabel: string;
  outcome: SwapOutcome | null;
  result: SwapResult;
  locked: boolean;
}

function shortAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

function SideRow({
  label,
  side,
  sealed,
}: {
  label: string | null;
  side: SwapSide;
  sealed: boolean;
}) {
  if (!side.token) return null;
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div className="flex min-w-0 flex-col gap-2">
        {label && <span className="text-sm text-muted-foreground">{label}</span>}
        <Tint sealed={sealed} className="text-3xl">
          {swapCopy.tokenAmount(side.text || "0", side.token.symbol)}
        </Tint>
        <Tint sealed={sealed} className="text-sm text-muted-foreground">
          {side.value ?? ""}
        </Tint>
      </div>
      <TokenIcon token={side.token} size={32} />
    </div>
  );
}

function PairRow({ a, b }: { a: AppToken; b: AppToken }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <span className="flex -space-x-2">
        <TokenIcon token={a} size={28} className="ring-2 ring-surface" />
        <TokenIcon token={b} size={28} className="ring-2 ring-surface" />
      </span>
      <span className="font-semibold">{swapCopy.review.pairOnly(a.name, b.name)}</span>
    </div>
  );
}

export function ReviewDialog({
  open,
  onOpenChange,
  sell,
  buy,
  minimum,
  rate,
  address,
  onConfirm,
  onConfirmSteps,
  swapping,
  swappingLabel,
  outcome,
  result,
  locked,
}: ReviewDialogProps) {
  const [view, setView] = useState<View>("mine");
  const views: readonly { view: View; label: string }[] = [
    { view: "mine", label: swapCopy.review.youSee },
    { view: "public", label: swapCopy.review.othersSee },
  ];
  const sealed = view === "public";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col gap-4 p-5">
        <DialogTitle className="text-base font-semibold text-muted-foreground">
          {swapCopy.review.title}
        </DialogTitle>
        <DialogDescription className="sr-only">{swapCopy.review.description}</DialogDescription>
        {outcome ? (
          <SwapResultView
            outcome={outcome}
            result={result}
            locked={locked}
            onClose={() => onOpenChange(false)}
          />
        ) : (
          <>
            <div
              role="radiogroup"
              aria-label={swapCopy.review.viewLabel}
              className="grid grid-cols-2 gap-1 rounded-full bg-surface-2 p-1"
            >
              {views.map((option) => (
                <button
                  key={option.view}
                  type="button"
                  role="radio"
                  aria-checked={view === option.view}
                  onClick={() => setView(option.view)}
                  className={cn(
                    "h-9 cursor-pointer rounded-full text-sm font-semibold transition-colors",
                    view === option.view
                      ? "bg-surface text-foreground shadow-panel"
                      : "text-muted-foreground"
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {sealed && sell.token && buy.token ? (
              <div className="flex flex-col gap-2">
                <PairRow a={sell.token} b={buy.token} />
                <SideRow label={null} side={sell} sealed />
                <SideRow label={null} side={buy} sealed />
                <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
                  <li>{swapCopy.review.directionHidden}</li>
                  <li>{swapCopy.review.amountsHidden}</li>
                </ul>
              </div>
            ) : (
              <div className="flex flex-col">
                <SideRow label={swapCopy.sell} side={sell} sealed={false} />
                <SideRow label={swapCopy.buy} side={buy} sealed={false} />
              </div>
            )}
            <dl className="flex flex-col gap-2 border-t border-border pt-4 text-sm">
              {rate && (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{swapCopy.livePrice}</dt>
                  <dd>{swapCopy.rate(rate.base, rate.amount, rate.quote)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{swapCopy.fee}</dt>
                <dd>{swapCopy.feeValue}</dd>
              </div>
              {minimum !== null && buy.token && (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{swapCopy.minimumReceived}</dt>
                  <dd>
                    <Tint sealed={sealed}>
                      {swapCopy.tokenAmount(
                        formatAmount(minimum, buy.token.decimals),
                        buy.token.symbol
                      )}
                    </Tint>
                  </dd>
                </div>
              )}
              {address && (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{swapCopy.review.yourWallet}</dt>
                  <dd>{shortAddress(address)}</dd>
                </div>
              )}
            </dl>
            <Button size="main" disabled={swapping} onClick={() => onConfirm()}>
              {swapping ? swappingLabel : swapCopy.review.confirm}
            </Button>
            {onConfirmSteps && <StepByStep disabled={swapping} onPress={onConfirmSteps} />}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
