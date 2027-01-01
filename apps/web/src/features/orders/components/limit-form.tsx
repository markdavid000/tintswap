"use client";

import type { ReactNode } from "react";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { Segmented } from "@/components/shared/segmented";
import { TokenPicker } from "@/components/shared/token-picker";
import { TradeCard } from "@/components/shared/trade-card";
import { TradeTabs } from "@/components/shared/trade-tabs";
import { ChevronDownIcon, InfoCircleIcon } from "@/components/ui/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatAmount, formatCompact } from "@/lib/amount";
import { type LivePrice, useLimitForm } from "../hooks/use-limit-form";
import type { ExpiryChoice } from "../lib/schedule";
import { formatPrice } from "../lib/terms";
import type { OrderSide } from "../types";
import { ordersCopy } from "../copy";
import { AmountField } from "./amount-field";
import { FormAction } from "./form-button";
import { TokenButton } from "./token-button";

const copy = ordersCopy.limit;

const SIDES: readonly { value: OrderSide; label: string; icon: string }[] = (
  ["buy", "sell"] as const
).map((value) => ({ value, label: copy.sides[value], icon: copy.sides[value] }));

const EXPIRIES: readonly { value: ExpiryChoice; label: string; icon: string }[] = (
  ["1d", "3d", "7d"] as const
).map((value) => ({ value, label: copy.expiry[value], icon: copy.expiry[value] }));

const SHIFTS: Record<OrderSide, readonly number[]> = { sell: [1, 5, 10], buy: [-1, -5, -10] };

const chip =
  "cursor-pointer rounded-full border border-border bg-surface px-3 py-1 text-sm font-semibold text-foreground hover:bg-surface-3 focus-visible:ring-4 focus-visible:ring-accent/25 focus-visible:outline-none disabled:cursor-default disabled:opacity-50";

function liveText(live: LivePrice, quote: string) {
  if (live.status === "loading") return copy.loadingPrice;
  if (live.status === "missing") return copy.noPrice;
  return copy.now(formatPrice(live.price), quote);
}

interface LimitFormProps {
  actions?: ReactNode;
  onPlaced?: () => void;
}

export function LimitForm({ actions, onPlaced }: LimitFormProps) {
  const form = useLimitForm(onPlaced);
  const baseSymbol = form.base?.symbol ?? "";
  const quoteSymbol = form.quote?.symbol ?? "";

  return (
    <TradeCard
      title={copy.title}
      heading={<TradeTabs active="limit" />}
      actions={actions}
      className="max-w-[520px]"
    >
      <Segmented
        label={copy.sideLabel}
        value={form.side}
        onChange={form.switchSide}
        options={SIDES}
        className="m-1 mb-2"
      />
      <div className="flex flex-col gap-3 rounded-[20px] border border-border bg-surface p-4 transition-colors focus-within:border-foreground/15">
        <div className="flex flex-wrap items-center gap-2 text-base font-semibold text-muted-foreground">
          <span>{copy.when}</span>
          <TokenButton
            token={form.base}
            label={copy.pickBase}
            onPick={() => form.setPicking("base")}
          />
          <span>{copy.verb[form.side]}</span>
        </div>
        <div className="flex items-center gap-3">
          <input
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            placeholder="0"
            aria-label={copy.priceInput(baseSymbol, quoteSymbol)}
            value={form.priceText}
            onChange={(event) => form.typePrice(event.target.value.replace(",", "."))}
            className="min-w-0 flex-1 bg-transparent text-3xl font-normal outline-none placeholder:text-faint-foreground sm:text-4xl"
          />
          <TokenButton
            token={form.quote}
            label={copy.pickQuote}
            onPick={() => form.setPicking("quote")}
          />
          <span className="shrink-0 text-base font-semibold text-muted-foreground">
            {copy.tail[form.side]}
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[15px] text-muted-foreground sm:text-base">
          <span aria-live="polite">{liveText(form.live, quoteSymbol)}</span>
          <div className="flex items-center gap-1.5">
            {[0, ...SHIFTS[form.side]].map((percent) => (
              <button
                key={percent}
                type="button"
                disabled={form.live.status !== "ready"}
                onClick={() => form.pickPercent(percent)}
                className={chip}
              >
                {percent === 0 ? copy.market : copy.shift(percent)}
              </button>
            ))}
          </div>
        </div>
      </div>
      <AmountField
        label={copy.amountLead[form.side]}
        token={form.sell}
        text={form.amountText}
        onType={form.typeAmount}
        balance={form.balance}
      />
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-2 px-2 pt-1">
        <p
          aria-live="polite"
          title={
            form.expected && form.buy
              ? copy.expected(formatAmount(form.expected, form.buy.decimals), form.buy.symbol)
              : undefined
          }
          className="text-[15px] text-foreground sm:text-base"
        >
          {form.expected !== null &&
            form.buy &&
            form.expected > 0n &&
            copy.expected(formatCompact(form.expected, form.buy.decimals), form.buy.symbol)}
        </p>
        <Popover>
          <PopoverTrigger className="ml-auto inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[15px] font-semibold text-muted-foreground transition-colors outline-none hover:bg-surface-2 hover:text-foreground focus-visible:ring-4 focus-visible:ring-accent/25 sm:text-base">
            {copy.endsIn(copy.expiry[form.expiry])}
            <ChevronDownIcon className="size-4" />
          </PopoverTrigger>
          <PopoverContent className="flex w-64 flex-col gap-3 p-3">
            <p className="px-1 text-base font-semibold text-foreground">{copy.endsLabel}</p>
            <Segmented
              label={copy.endsLabel}
              value={form.expiry}
              onChange={form.setExpiry}
              options={EXPIRIES}
            />
          </PopoverContent>
        </Popover>
      </div>
      <p className="flex gap-2 px-2 pt-1 text-[15px] text-muted-foreground sm:text-base">
        <InfoCircleIcon aria-hidden className="mt-1 size-4 shrink-0" />
        <span>{copy.note}</span>
      </p>
      <FormAction
        button={form.button}
        go={copy.place}
        working={form.working}
        workingLabel={form.workingLabel}
        onPress={form.press}
      />
      <TokenPicker
        open={form.picking !== null}
        onOpenChange={(open) => !open && form.setPicking(null)}
        selected={form.picking === "base" ? (form.base?.key ?? null) : (form.quote?.key ?? null)}
        onPick={form.pick}
      />
      <ConnectWalletDialog
        open={form.connectOpen}
        onOpenChange={form.setConnectOpen}
        wallets={form.wallet.wallets}
        connecting={form.wallet.connecting}
        onConnect={form.wallet.connect}
      />
    </TradeCard>
  );
}
