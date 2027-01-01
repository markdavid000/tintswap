"use client";

import { useId } from "react";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { Segmented } from "@/components/shared/segmented";
import { TokenPicker } from "@/components/shared/token-picker";
import { TradeCard } from "@/components/shared/trade-card";
import { TradeTabs } from "@/components/shared/trade-tabs";
import { InfoCircleIcon } from "@/components/ui/icons";
import { formatAmount } from "@/lib/amount";
import { usePlanForm } from "../hooks/use-plan-form";
import type { IntervalChoice } from "../lib/schedule";
import { shortDate } from "../lib/time";
import { ordersCopy } from "../copy";
import { AmountField } from "./amount-field";
import { FormAction } from "./form-button";
import { TokenButton } from "./token-button";

const copy = ordersCopy.plan;

const INTERVALS: readonly { value: IntervalChoice; label: string; icon: string }[] = (
  ["hourly", "daily", "weekly"] as const
).map((value) => ({ value, label: copy.intervals[value], icon: copy.intervals[value] }));

export function PlanForm() {
  const form = usePlanForm();
  const runsId = useId();

  return (
    <TradeCard
      title={copy.title}
      heading={<TradeTabs active="scheduled" />}
      className="max-w-[520px]"
    >
      <AmountField
        label={copy.totalLabel}
        token={form.sell}
        text={form.totalText}
        onType={form.typeTotal}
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
      <div className="grid gap-3 rounded-[20px] border border-border bg-surface p-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-muted-foreground">{copy.everyLabel}</p>
          <Segmented
            label={copy.everyLabel}
            value={form.interval}
            onChange={form.pickInterval}
            options={INTERVALS}
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={runsId} className="text-sm font-semibold text-muted-foreground">
            {copy.runsLabel}
          </label>
          <input
            id={runsId}
            inputMode="numeric"
            autoComplete="off"
            value={form.runsText}
            onChange={(event) => form.typeRuns(event.target.value)}
            className="h-10 rounded-full bg-surface-3 px-4 text-lg font-semibold outline-none focus-visible:ring-4 focus-visible:ring-accent/25"
          />
        </div>
      </div>
      <div aria-live="polite" className="flex flex-col gap-1 px-2 pt-2 text-sm text-foreground">
        {form.each !== null && form.each > 0n && form.sell && (
          <p>{copy.perRun(formatAmount(form.each, form.sell.decimals), form.sell.symbol)}</p>
        )}
        {form.lastRunAt !== null && (
          <p className="text-muted-foreground">{copy.endsOn(shortDate(form.lastRunAt))}</p>
        )}
      </div>
      <p className="flex gap-2 px-2 pt-2 text-sm text-muted-foreground">
        <InfoCircleIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>{copy.note}</span>
      </p>
      <FormAction
        button={form.button}
        go={copy.create}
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
