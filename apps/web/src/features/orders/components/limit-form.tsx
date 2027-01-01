"use client";

import type { ReactNode } from "react";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { Segmented } from "@/components/shared/segmented";
import { TokenPicker } from "@/components/shared/token-picker";
import { TradeCard } from "@/components/shared/trade-card";
import { TradeTabs } from "@/components/shared/trade-tabs";
import { ArrowDownIcon } from "@/components/ui/icons";
import { formatAmount, formatCompact } from "@/lib/amount";
import { useLimitForm } from "../hooks/use-limit-form";
import type { ExpiryChoice } from "../lib/schedule";
import { ordersCopy } from "../copy";
import { AmountField } from "./amount-field";
import { FormAction } from "./form-button";
import { PricePanel } from "./price-panel";

const copy = ordersCopy.limit;

const EXPIRIES: readonly { value: ExpiryChoice; label: string; icon: string }[] = (
  ["1d", "3d", "7d"] as const
).map((value) => ({ value, label: copy.expiry[value], icon: copy.expiry[value] }));

interface LimitFormProps {
  actions?: ReactNode;
  onPlaced?: () => void;
}

export function LimitForm({ actions, onPlaced }: LimitFormProps) {
  const form = useLimitForm(onPlaced);
  const expected = form.expected !== null && form.expected > 0n && form.buy ? form.expected : null;

  return (
    <TradeCard
      title={copy.title}
      heading={<TradeTabs active="limit" />}
      actions={actions}
      className="max-w-[520px]"
    >
      <PricePanel
        base={form.base}
        quote={form.quote}
        inverted={form.inverted}
        text={form.shown}
        shift={form.shift}
        hasMarket={form.hasMarket}
        onType={form.typePrice}
        onShift={form.pickShift}
        onFlip={form.flipPrice}
        onPickBase={() => form.setPicking(form.inverted ? "buy" : "sell")}
        onPickQuote={() => form.setPicking(form.inverted ? "sell" : "buy")}
      />
      <div className="relative flex flex-col gap-1">
        <AmountField
          label={copy.sell}
          token={form.sell}
          entry={{ kind: "input", text: form.amountText, onType: form.typeAmount }}
          pickLabel={copy.pickSell}
          onPick={() => form.setPicking("sell")}
          balance={form.balance}
        />
        <button
          type="button"
          aria-label={copy.flipTokens}
          onClick={form.flipTokens}
          className="absolute top-1/2 left-1/2 z-10 inline-flex size-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-2xl border-4 border-surface bg-surface-3 text-foreground transition-[rotate,background-color] duration-300 ease-(--ease-out-soft) hover:rotate-180 hover:bg-border motion-reduce:transition-none motion-reduce:hover:rotate-0"
        >
          <ArrowDownIcon className="icon-tinted" />
        </button>
        <AmountField
          label={copy.buy}
          token={form.buy}
          entry={{
            kind: "output",
            shown: expected !== null && form.buy ? formatCompact(expected, form.buy.decimals) : "0",
            full: expected !== null && form.buy ? formatAmount(expected, form.buy.decimals) : null,
          }}
          pickLabel={copy.pickBuy}
          onPick={() => form.setPicking("buy")}
        />
      </div>
      <div className="flex items-center justify-between gap-3 px-2 pt-2">
        <p className="text-sm font-semibold text-muted-foreground">{copy.expires}</p>
        <Segmented
          label={copy.expires}
          value={form.expiry}
          onChange={form.setExpiry}
          options={EXPIRIES}
          className="w-full max-w-[260px]"
        />
      </div>
      <FormAction
        button={form.button}
        go={copy.place}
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
