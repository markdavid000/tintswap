"use client";

import { WalletCheckingLabel } from "@/components/shared/wallet-checking";
import { cn } from "cn";
import type { ReactNode } from "react";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { InfoTip } from "@/components/shared/info-tip";
import { Segmented } from "@/components/shared/segmented";
import { TokenPicker } from "@/components/shared/token-picker";
import { TradeCard } from "@/components/shared/trade-card";
import { Button, ButtonLink } from "@/components/ui/button";
import { ArrowDownIcon, ChartIcon } from "@/components/ui/icons";
import { faucetHref } from "@/config/tokens";
import { formatAmount } from "@/lib/amount";
import { usePriceChart } from "../hooks/use-price-chart";
import { type SwapButton, useSwapCard } from "../hooks/use-swap-card";
import { swapCopy } from "../copy";
import { AmountPanel } from "./amount-panel";
import { PriceChart } from "./price-chart";
import { ReviewDialog } from "./review-dialog";
import { SettingsPopover } from "./settings-popover";
import { TokenOrbs } from "./token-orbs";

function buttonText(button: SwapButton) {
  switch (button.kind) {
    case "select-token":
      return swapCopy.button.selectToken;
    case "enter-amount":
      return swapCopy.button.enterAmount;
    case "loading-prices":
      return swapCopy.button.loadingPrices;
    case "prices-failed":
      return swapCopy.button.pricesFailed;
    case "no-price":
      return button.token.group === "crypto"
        ? swapCopy.button.noPrice(button.token.name)
        : swapCopy.button.marketClosed(button.token.name);
    case "too-small":
      return swapCopy.button.tooSmall;
    case "over-limit":
      return swapCopy.button.overLimit(
        formatAmount(button.limit, button.token.decimals),
        button.token.name
      );
    case "not-enough":
      return swapCopy.button.notEnough(button.token.symbol);
    case "get-tokens":
      return swapCopy.button.getTokens(button.token.symbol);
    case "reveal":
      return button.revealing ? swapCopy.button.revealing : swapCopy.button.revealToSwap;
    case "checking-balance":
      return swapCopy.button.checkingBalance;
    case "balance-failed":
      return swapCopy.button.balanceFailed;
    case "checking-wallet":
      return <WalletCheckingLabel />;
    case "connect":
      return swapCopy.button.connect;
    case "switch":
      return swapCopy.button.switchNetwork;
    case "review":
      return swapCopy.button.review;
  }
}

const ACTIVE: ReadonlySet<SwapButton["kind"]> = new Set([
  "connect",
  "switch",
  "review",
  "prices-failed",
  "reveal",
  "balance-failed",
]);

interface SwapCardProps {
  stage?: boolean;
  heading?: ReactNode;
}

export function SwapCard({ stage = false, heading }: SwapCardProps) {
  const card = useSwapCard();
  const chart = usePriceChart(card.sell.token, card.buy.token);
  const chartOpen = !stage && chart.open;
  const pickingSide = card.picking;
  const address =
    card.wallet.state.status === "connected" || card.wallet.state.status === "wrong-network"
      ? card.wallet.state.address
      : null;

  return (
    <>
      {stage && <TokenOrbs onPick={(token) => card.pick("buy", token)} />}
      <div
        data-chart={chartOpen ? "open" : "closed"}
        className={cn(
          "group/chart relative mx-auto w-full transition-transform duration-500 ease-(--ease-out-soft) motion-reduce:transition-none xl:data-[chart=open]:translate-x-[292px]",
          stage ? "max-w-[480px]" : "max-w-[520px]"
        )}
      >
        {!stage && (
          <div
            inert={!chartOpen}
            className="absolute top-12 right-[calc(100%+24px)] z-0 hidden w-[560px] translate-x-[320px] opacity-0 transition-[translate,opacity] duration-[500ms,250ms] ease-(--ease-out-soft) group-data-[chart=open]/chart:translate-x-0 group-data-[chart=open]/chart:opacity-100 group-data-[chart=open]/chart:duration-[500ms,400ms] motion-reduce:transition-none xl:block"
          >
            <PriceChart chart={chart} />
          </div>
        )}
        <TradeCard
          title={swapCopy.title}
          heading={heading}
          className={cn(
            "relative z-10",
            stage ? "pointer-events-auto animate-enter-up [animation-delay:420ms]" : "max-w-[520px]"
          )}
          actions={
            <div className="flex items-center gap-1">
              {card.canPayVisible && card.from === "visible" && (
                <InfoTip label={swapCopy.visibleAbout}>{swapCopy.visibleNote}</InfoTip>
              )}
              {!stage && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-pressed={chart.open}
                  aria-label={chart.open ? swapCopy.chart.hide : swapCopy.chart.show}
                  onClick={chart.toggle}
                  className={cn(
                    "hidden xl:inline-flex",
                    chart.open && "bg-surface-2 text-foreground"
                  )}
                >
                  <ChartIcon className="icon-tinted" />
                </Button>
              )}
              <SettingsPopover
                slippageBps={card.form.slippageBps}
                deadlineMinutes={card.form.deadlineMinutes}
                dispatch={card.dispatch}
              />
            </div>
          }
        >
          {card.canPayVisible && (
            <div className="flex flex-col gap-2 pb-2">
              <Segmented
                label={swapCopy.payFrom}
                value={card.from}
                onChange={card.setFrom}
                options={[
                  {
                    value: "hidden",
                    label: swapCopy.fromOptions.hidden,
                    icon: swapCopy.fromOptions.hidden,
                  },
                  {
                    value: "visible",
                    label: swapCopy.fromOptions.visible,
                    icon: swapCopy.fromOptions.visible,
                  },
                ]}
              />
            </div>
          )}
          <div className="relative flex flex-col gap-1">
            <AmountPanel
              label={swapCopy.sell}
              side={card.sell}
              filled={false}
              onType={(text) => card.typeAmount("sell", text)}
              onPickToken={() => card.setPicking("sell")}
              balance={{ state: card.balance, onShare: card.fillShare }}
            />
            <button
              type="button"
              aria-label={swapCopy.flip}
              onClick={() => card.dispatch({ type: "flip" })}
              className="absolute top-1/2 left-1/2 z-10 inline-flex size-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-2xl border-4 border-surface bg-surface-3 text-foreground transition-[rotate,background-color] duration-300 ease-(--ease-out-soft) hover:rotate-180 hover:bg-border"
            >
              <ArrowDownIcon className="icon-tinted" />
            </button>
            <AmountPanel
              label={swapCopy.buy}
              side={card.buy}
              filled
              onType={(text) => card.typeAmount("buy", text)}
              onPickToken={() => card.setPicking("buy")}
              quickPicks={{
                tokens: card.quickPicks,
                onPick: (token) => card.pick("buy", token.key),
              }}
            />
          </div>
          {card.rate && (
            <p className="px-2 pt-2 text-sm text-muted-foreground">
              {swapCopy.rate(card.rate.base, card.rate.amount, card.rate.quote)}
            </p>
          )}
          {card.button.kind === "get-tokens" ? (
            <ButtonLink href={faucetHref(card.button.token)} size="main" className="mt-2">
              {buttonText(card.button)}
            </ButtonLink>
          ) : (
            <Button
              size="main"
              className="mt-2"
              disabled={
                !ACTIVE.has(card.button.kind) ||
                (card.button.kind === "reveal" && card.button.revealing)
              }
              onClick={card.press}
            >
              {buttonText(card.button)}
            </Button>
          )}
          <TokenPicker
            open={pickingSide !== null}
            onOpenChange={(open) => !open && card.setPicking(null)}
            selected={pickingSide === "sell" ? card.form.sell : card.form.buy}
            onPick={(token) => pickingSide && card.pick(pickingSide, token.key)}
            pools={card.pools}
            lock={pickingSide ? card.lockFor(pickingSide) : null}
          />
          <ConnectWalletDialog
            open={card.connectOpen}
            onOpenChange={card.setConnectOpen}
            wallets={card.wallet.wallets}
            connecting={card.wallet.connecting}
            onConnect={card.wallet.connect}
          />
          <ReviewDialog
            open={card.reviewOpen}
            onOpenChange={card.setReviewOpen}
            sell={card.sell}
            buy={card.buy}
            minimum={card.minimum}
            rate={card.rate}
            address={address}
            onConfirm={() => card.confirm()}
            onConfirmSteps={card.swap.offerSteps ? () => card.confirm("steps") : null}
            swapping={card.swap.working}
            swappingLabel={card.swap.label}
            outcome={card.outcome}
            result={card.result}
            locked={card.reviewLocked}
          />
        </TradeCard>
      </div>
    </>
  );
}
