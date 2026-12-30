"use client";

import { useState } from "react";
import { sharedCopy } from "@/components/shared/copy";
import { type AppToken, findToken } from "@/config/tokens";
import { useHiddenBalance } from "@/hooks/use-hidden-balance";
import { useNow } from "@/hooks/use-now";
import { useWallet } from "@/hooks/use-wallet";
import { isAmountInput, parseAmount } from "@/lib/amount";
import { type FormProblem, chooseFormButton } from "../lib/form-button";
import { INTERVAL_SECONDS, type IntervalChoice, parseRuns, perRun, planEnd } from "../lib/schedule";
import { useActivePlans } from "./use-job-lists";
import { useCreatePlan } from "./use-create-plan";
import type { PickingSide } from "./use-limit-form";

const MAX_ACTIVE = 3;

export function usePlanForm() {
  const [sellKey, setSellKey] = useState("USDT");
  const [buyKey, setBuyKey] = useState("BTC");
  const [totalText, setTotalText] = useState("");
  const [runsText, setRunsText] = useState("4");
  const [interval, pickInterval] = useState<IntervalChoice>("daily");
  const [picking, setPicking] = useState<PickingSide | null>(null);
  const [connectOpen, setConnectOpen] = useState(false);
  const wallet = useWallet(sharedCopy.wallet);
  const now = useNow();
  const plans = useActivePlans();
  const sell = findToken(sellKey);
  const buy = findToken(buyKey);
  const balance = useHiddenBalance(sell);
  const create = useCreatePlan(() => setTotalText(""));

  const total = sell ? parseAmount(totalText, sell.decimals) : null;
  const runs = parseRuns(runsText);
  const each = total !== null && runs !== null ? perRun(total, runs) : null;
  const seconds = INTERVAL_SECONDS[interval];
  const lastRunAt = runs !== null && now > 0n ? now + seconds * BigInt(runs - 1) : null;
  let problem: FormProblem | null = null;
  if (runs === null) problem = { kind: "enter-runs" };
  else if (each === 0n) problem = { kind: "too-small" };
  const full = plans.status === "ready" && plans.items.length >= MAX_ACTIVE;
  const button = chooseFormButton({
    sell,
    buy,
    amount: total,
    problem,
    wallet: wallet.state.status,
    balance,
    full,
  });

  function typeTotal(text: string) {
    if (isAmountInput(text)) setTotalText(text);
  }

  function typeRuns(text: string) {
    if (/^\d{0,2}$/.test(text)) setRunsText(text);
  }

  function pick(token: AppToken) {
    if (picking === "sell") {
      if (token.key === buyKey) setBuyKey(sellKey);
      setSellKey(token.key);
      setTotalText("");
    } else if (picking === "buy") {
      if (token.key === sellKey) setSellKey(buyKey);
      setBuyKey(token.key);
    }
    setPicking(null);
  }

  function press() {
    if (button.kind === "connect") setConnectOpen(true);
    else if (button.kind === "switch") wallet.switchNetwork();
    else if (button.kind === "reveal" && balance.status === "sealed") balance.reveal();
    else if (button.kind === "balance-failed" && balance.status === "failed") balance.retry();
    else if (button.kind === "go" && sell && buy && total && each && runs !== null) {
      create.start({
        sell,
        buy,
        budget: total,
        amountPerRun: each,
        interval: seconds,
        endsAt: planEnd(BigInt(Math.floor(Date.now() / 1000)), seconds, runs),
      });
    }
  }

  return {
    sell,
    buy,
    totalText,
    typeTotal,
    runsText,
    typeRuns,
    interval,
    pickInterval,
    each,
    lastRunAt,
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
    workingLabel: create.label,
  };
}
