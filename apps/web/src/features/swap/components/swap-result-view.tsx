"use client";

import { TokenIcon } from "@/components/shared/token-icon";
import { Button } from "@/components/ui/button";
import { ArrowRightUpIcon, CheckCircleIcon, InfoCircleIcon } from "@/components/ui/icons";
import { explorerReceiptUrl } from "@/config/chain";
import { formatAmount } from "@/lib/amount";
import type { SwapOutcome } from "../hooks/use-swap";
import type { SwapResult } from "../hooks/use-swap-result";
import { swapCopy } from "../copy";

interface SwapResultViewProps {
  outcome: SwapOutcome;
  result: SwapResult;
  locked: boolean;
  onClose: () => void;
}

export function SwapResultView({ outcome, result, locked, onClose }: SwapResultViewProps) {
  const returned = result.status === "returned";
  return (
    <div className="flex flex-col items-center gap-4 py-2 text-center" aria-live="polite">
      <span className="relative">
        <TokenIcon token={returned ? outcome.sold : outcome.bought} size={56} />
        <span className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full bg-surface">
          {returned ? (
            <InfoCircleIcon className="icon-tinted size-5" />
          ) : (
            <CheckCircleIcon className="size-6 motion-pop text-accent" />
          )}
        </span>
      </span>
      <h3 className="text-xl font-semibold">
        {returned ? swapCopy.result.returnedTitle : swapCopy.result.filledTitle}
      </h3>
      {result.status === "filled" && (
        <p className="motion-swap text-3xl">
          {swapCopy.result.received(
            formatAmount(result.received, outcome.bought.decimals),
            outcome.bought.symbol
          )}
        </p>
      )}
      {result.status === "returned" && (
        <>
          <p className="text-muted-foreground">{swapCopy.result.returnedBody}</p>
          <p className="motion-swap text-lg font-semibold">
            {swapCopy.result.cameBack(
              formatAmount(result.refunded, outcome.sold.decimals),
              outcome.sold.symbol
            )}
          </p>
          {outcome.from === "visible" && (
            <p className="text-sm text-muted-foreground">{swapCopy.result.cameBackHidden}</p>
          )}
        </>
      )}
      {result.status === "loading" && (
        <p className="animate-pulse text-muted-foreground">{swapCopy.result.revealing}</p>
      )}
      {result.status === "sealed" && (
        <>
          <p className="text-muted-foreground">{swapCopy.result.sealedBody}</p>
          <Button variant="soft" disabled={result.revealing} onClick={result.reveal}>
            {result.revealing ? swapCopy.result.revealing : swapCopy.result.reveal}
          </Button>
        </>
      )}
      {result.status === "failed" && (
        <>
          <p className="text-muted-foreground">{swapCopy.result.failed}</p>
          <Button variant="soft" onClick={result.retry}>
            {swapCopy.result.retry}
          </Button>
        </>
      )}
      {result.status === "unreadable" && (
        <p className="text-muted-foreground">{swapCopy.result.unreadable}</p>
      )}
      <a
        href={explorerReceiptUrl(outcome.receipt)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        {swapCopy.result.viewReceipt}
        <ArrowRightUpIcon className="size-4" />
      </a>
      <Button size="main" className="mt-2" disabled={locked} onClick={onClose}>
        {swapCopy.result.done}
      </Button>
    </div>
  );
}
