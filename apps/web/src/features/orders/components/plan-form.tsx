"use client";

import { type ReactNode, useId } from "react";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { Segmented } from "@/components/shared/segmented";
import { TokenPicker } from "@/components/shared/token-picker";
import { TradeCard } from "@/components/shared/trade-card";
import { TradeTabs } from "@/components/shared/trade-tabs";
import { InfoCircleIcon } from "@/components/ui/icons";
import { formatAmount, formatCompact } from "@/lib/amount";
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

const stepper =
  "inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-xl font-semibold text-foreground transition-colors hover:bg-border focus-visible:ring-4 focus-visible:ring-accent/25 focus-visible:outline-none";

interface PlanFormProps {
  actions?: ReactNode;
  onCreated?: () => void;
}

export function PlanForm({ actions, onCreated }: PlanFormProps) {
  const form = usePlanForm(onCreated);
  const runsId = useId();
  const symbol = form.sell?.symbol ?? "";
  const preview =
    form.runs === 1
      ? copy.previewOne
      : form.runs !== null && form.lastRunAt !== null
        ? copy.preview(copy.unit[form.interval], form.runs, shortDate(form.lastRunAt))
        : null;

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
        text={form.perBuyText}
        onType={form.typePerBuy}
        onPick={() => form.setPicking("sell")}
        balance={form.balance}
      />
      <div className="flex items-center justify-between gap-3 rounded-[20px] bg-surface-2 p-4">
        <p className="text-base font-semibold text-muted-foreground">{copy.buyToken}</p>
        <TokenButton
          token={form.buy}
          label={ordersCopy.pickToken}
          onPick={() => form.setPicking("buy")}
        />
      </div>
      <div className="grid gap-4 rounded-[20px] border border-border bg-surface p-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <p className="text-base font-semibold text-muted-foreground">{copy.everyLabel}</p>
          <Segmented
            label={copy.everyLabel}
            value={form.interval}
            onChange={form.pickInterval}
            options={INTERVALS}
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={runsId} className="text-base font-semibold text-muted-foreground">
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
      <div
        aria-live="polite"
        className="flex flex-col gap-1.5 rounded-[20px] bg-surface-2 px-4 py-3 text-[15px] sm:text-base"
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-semibold text-muted-foreground">{copy.totalLabel}</span>
          <span
            data-testid="plan-total"
            title={
              form.total !== null && form.sell
                ? copy.total(formatAmount(form.total, form.sell.decimals), symbol)
                : undefined
            }
            className="text-lg font-semibold text-foreground tabular-nums"
          >
            {form.total !== null && form.sell
              ? copy.total(formatCompact(form.total, form.sell.decimals), symbol)
              : copy.total("0", symbol)}
          </span>
        </div>
        {preview && <p className="text-muted-foreground">{preview}</p>}
      </div>
      <p className="flex gap-2 px-2 pt-1 text-[15px] text-muted-foreground sm:text-base">
        <InfoCircleIcon aria-hidden className="mt-1 size-4 shrink-0" />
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
