"use client";

import { useId } from "react";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { Segmented } from "@/components/shared/segmented";
import { TokenPicker } from "@/components/shared/token-picker";
import { TradeCard } from "@/components/shared/trade-card";
import { TradeTabs } from "@/components/shared/trade-tabs";
import { InfoCircleIcon } from "@/components/ui/icons";
import { formatAmount } from "@/lib/amount";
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
  "cursor-pointer rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-surface-3 focus-visible:ring-4 focus-visible:ring-accent/25 focus-visible:outline-none disabled:cursor-default disabled:opacity-50";

function liveText(live: LivePrice, quote: string) {
  if (live.status === "loading") return copy.loadingPrice;
  if (live.status === "missing") return copy.noPrice;
  return copy.now(formatPrice(live.price), quote);
}

export function LimitForm() {
  const form = useLimitForm();
  const priceId = useId();
  const baseSymbol = form.base?.symbol ?? "";
  const quoteSymbol = form.quote?.symbol ?? "";

  return (
    <TradeCard title={copy.title} heading={<TradeTabs active="limit" />} className="max-w-[520px]">
      <Segmented
        label={copy.sideLabel}
        value={form.side}
        onChange={form.switchSide}
        options={SIDES}
        className="m-1 mb-2"
      />
      <AmountField
        label={copy.sell}
        token={form.sell}
        text={form.amountText}
        onType={form.typeAmount}
        onPick={() => form.setPicking("sell")}
        balance={form.balance}
      />
      <div className="flex items-center justify-between gap-3 rounded-[20px] bg-surface-2 p-4">
        <p className="text-sm font-semibold text-muted-foreground">{copy.buyToken}</p>
        <TokenButton
          token={form.buy}
          label={ordersCopy.pickToken}
          onPick={() => form.setPicking("buy")}
        />
      </div>
      <div className="flex flex-col gap-2 rounded-[20px] border border-border bg-surface p-4">
        <label htmlFor={priceId} className="text-sm font-semibold text-muted-foreground">
          {form.side === "sell"
            ? copy.priceLabel.sell(baseSymbol)
            : copy.priceLabel.buy(baseSymbol)}
        </label>
        <div className="flex items-baseline gap-2">
          <input
            id={priceId}
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            placeholder="0"
            value={form.priceText}
            onChange={(event) => form.typePrice(event.target.value.replace(",", "."))}
            className="min-w-0 flex-1 bg-transparent text-3xl font-normal outline-none placeholder:text-faint-foreground"
          />
          <span className="text-lg font-semibold text-muted-foreground">{quoteSymbol}</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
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
      <div className="flex flex-wrap items-center justify-between gap-3 px-2 pt-2">
        <p className="text-sm font-semibold text-muted-foreground">{copy.expiryLabel}</p>
        <Segmented
          label={copy.expiryLabel}
          value={form.expiry}
          onChange={form.setExpiry}
          options={EXPIRIES}
          className="w-60"
        />
      </div>
      {form.expected !== null && form.buy && (
        <p className="px-2 pt-2 text-sm text-foreground">
          {copy.expected(formatAmount(form.expected, form.buy.decimals), form.buy.symbol)}
        </p>
      )}
      <p className="flex gap-2 px-2 pt-2 text-sm text-muted-foreground">
        <InfoCircleIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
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
        selected={form.picking === "sell" ? (form.sell?.key ?? null) : (form.buy?.key ?? null)}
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
