"use client";

import type { Address } from "viem";
import { appTokens } from "@/config/tokens";
import { useAction } from "@/hooks/use-action";
import type { HiddenBalances } from "@/hooks/use-hidden-balances";
import type { Activity } from "@/lib/activity";
import { activityCopy } from "../copy";
import { buildStatement, type StatementBalance, statementFileName } from "../lib/statement";

const copy = activityCopy.statement;

function revealedBalances(hidden: HiddenBalances): StatementBalance[] {
  if (hidden.status !== "revealed") return [];
  return appTokens.flatMap((token) => {
    const amount = hidden.amounts.get(token.key);
    return amount === undefined || amount === 0n ? [] : [{ token, amount }];
  });
}

function saveFile(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(["\uFEFF", text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

interface StatementOptions {
  address: Address | null;
  entries: readonly Activity[];
  ready: boolean;
  hidden: HiddenBalances;
}

export function useStatement({ address, entries, ready, hidden }: StatementOptions) {
  const balances = revealedBalances(hidden);
  const action = useAction({
    id: "statement",
    working: copy.preparing,
    confirmInWallet: copy.preparing,
    done: copy.done,
    run: async () => {
      if (!address) throw new Error("No wallet is connected.");
      const now = new Date();
      const text = buildStatement(
        { entries, balances, generatedAt: Math.floor(now.getTime() / 1000) },
        copy
      );
      saveFile(statementFileName(address, now), text);
    },
  });

  return {
    disabled:
      address === null ||
      !ready ||
      hidden.status === "loading" ||
      entries.length + balances.length === 0 ||
      action.working,
    working: action.working,
    start: action.start,
  };
}
