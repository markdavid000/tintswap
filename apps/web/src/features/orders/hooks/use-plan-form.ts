"use client";

import { useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { type AppToken, findToken } from "@/config/tokens";
import { useHiddenBalance } from "@/hooks/use-hidden-balance";
import { useWallet } from "@/hooks/use-wallet";
import type { ConfirmMode } from "@/hooks/use-wallet-batch";
import { isAmountInput, parseAmount } from "@/lib/amount";
import { chooseFormButton } from "../lib/form-button";
import {
  INTERVAL_SECONDS,
  type IntervalChoice,
  parseRuns,
  planBudget,
  planEnd,
  stepRuns,
} from "../lib/schedule";
import { useActivePlans } from "./use-job-lists";
import { useCreatePlan } from "./use-create-plan";

const MAX_ACTIVE = 3;

type PlanPicking = "sell" | "buy";

export function usePlanForm(onCreated?: () => void) {
  const [sellKey, setSellKey] = useState("USDT");
  const [buyKey, setBuyKey] = useState("BTC");
  const [perBuyText, setPerBuyText] = useState("");
  const [runsText, setRunsText] = useState("10");
  const [interval, pickInterval] = useState<IntervalChoice>("daily");
  const [picking, setPicking] = useState<PlanPicking | null>(null);
  const [connectOpen, setConnectOpen] = useState(false);
  const wallet = useWallet(sharedCopy.wallet);
  const plans = useActivePlans();
  const sell = findToken(sellKey);
  const buy = findToken(buyKey);
  const balance = useHiddenBalance(sell);
  const create = useCreatePlan(() => {
    setPerBuyText("");
    onCreated?.();
  });

  const perBuy = sell ? parseAmount(perBuyText, sell.decimals) : null;
  const runs = parseRuns(runsText);
  const total = perBuy !== null && runs !== null ? planBudget(perBuy, runs) : null;
  const seconds = INTERVAL_SECONDS[interval];
  const full = plans.status === "ready" && plans.items.length >= MAX_ACTIVE;
  const button = chooseFormButton({
    sell,
    buy,
    amount: runs === null ? perBuy : total,
    problem: runs === null ? { kind: "enter-runs" } : null,
    wallet: wallet.state.status,
    balance,
    full,
  });

  function typePerBuy(text: string) {
    if (isAmountInput(text)) setPerBuyText(text);
  }

  function typeRuns(text: string) {
    if (/^\d{0,2}$/.test(text)) setRunsText(text);
  }

  function stepBy(step: number) {
    setRunsText(String(stepRuns(runs, step)));
  }

  function pick(token: AppToken) {
    if (picking === "sell") {
      if (token.key === buyKey) setBuyKey(sellKey);
      setSellKey(token.key);
      setPerBuyText("");
    } else if (picking === "buy") {
      if (token.key === sellKey) setSellKey(buyKey);
      setBuyKey(token.key);
    }
    setPicking(null);
  }

  function press(mode: ConfirmMode = "auto") {
    if (button.kind === "connect") setConnectOpen(true);
    else if (button.kind === "switch") wallet.switchNetwork();
    else if (button.kind === "reveal" && balance.status === "sealed") balance.reveal();
    else if (button.kind === "balance-failed" && balance.status === "failed") balance.retry();
    else if (button.kind === "go" && sell && buy && perBuy && total && runs !== null) {
      create.start(
        {
          sell,
          buy,
          budget: total,
          amountPerRun: perBuy,
          interval: seconds,
          endsAt: planEnd(BigInt(Math.floor(Date.now() / 1000)), seconds, runs),
        },
        mode
      );
    }
  }

  return {
    sell,
    buy,
    perBuyText,
    typePerBuy,
    runs,
    runsText,
    typeRuns,
    stepBy,
    interval,
    pickInterval,
    total,
    balance,
    button,
    press,
    picking,
    setPicking,
    pick,
    connectOpen,
    setConnectOpen,
    wallet,
    working: create.working,
    pressSteps: create.offerSteps ? () => press("steps") : null,
    workingLabel: create.label,
  };
}
