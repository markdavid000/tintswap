"use client";

import { type ReactNode, useId } from "react";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { Segmented } from "@/components/shared/segmented";
import { TokenPicker } from "@/components/shared/token-picker";
import { TradeCard } from "@/components/shared/trade-card";
import { TradeTabs } from "@/components/shared/trade-tabs";
import { formatCompact } from "@/lib/amount";
import { usePlanForm } from "../hooks/use-plan-form";
import type { IntervalChoice } from "../lib/schedule";
import { ordersCopy } from "../copy";
import { AmountField } from "./amount-field";
import { FormAction } from "./form-button";
import { TokenButton } from "./token-button";

const copy = ordersCopy.plan;

const INTERVALS: readonly { value: IntervalChoice; label: string; icon: string }[] = (
  ["hourly", "daily", "weekly"] as const
).map((value) => ({ value, label: copy.intervals[value], icon: copy.intervals[value] }));

const stepper =
  "inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-xl font-semibold text-foreground transition-colors hover:bg-border focus-visible:ring-4 focus-visible:ring-accent/25 focus-visible:outline-none";

interface PlanFormProps {
  actions?: ReactNode;
  onCreated?: () => void;
}

export function PlanForm({ actions, onCreated }: PlanFormProps) {
  const form = usePlanForm(onCreated);
  const runsId = useId();
  const go =
    form.total !== null && form.total > 0n && form.sell
      ? copy.createTotal(formatCompact(form.total, form.sell.decimals), form.sell.symbol)
      : copy.create;

  return (
    <TradeCard
      title={copy.title}
      heading={<TradeTabs active="scheduled" />}
      actions={actions}
      className="max-w-[520px]"
    >
      <AmountField
        label={copy.perBuyLabel}
        token={form.sell}
        entry={{ kind: "input", text: form.perBuyText, onType: form.typePerBuy }}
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
      <div className="grid gap-4 rounded-[20px] border border-border bg-surface p-4 sm:grid-cols-2">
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
          <div className="flex items-center gap-1 rounded-full bg-surface-3 p-1">
            <button
              type="button"
              aria-label={copy.fewer}
              onClick={() => form.stepBy(-1)}
              className={stepper}
            >
              {copy.fewerSign}
            </button>
            <input
              id={runsId}
              inputMode="numeric"
              autoComplete="off"
              value={form.runsText}
              onChange={(event) => form.typeRuns(event.target.value)}
              className="h-8 min-w-0 flex-1 bg-transparent text-center text-lg font-semibold tabular-nums outline-none"
            />
            <button
              type="button"
              aria-label={copy.more}
              onClick={() => form.stepBy(1)}
              className={stepper}
            >
              {copy.moreSign}
            </button>
          </div>
        </div>
      </div>
      <FormAction
        button={form.button}
        go={go}
        working={form.working}
        workingLabel={form.workingLabel}
        onPress={form.press}
        onSteps={form.pressSteps}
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
