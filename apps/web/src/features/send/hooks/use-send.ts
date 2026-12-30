"use client";

import { useConfidentialTransfer } from "@zama-fhe/react-sdk";
import { type Address, type Hash, zeroAddress } from "viem";
import { useConnection } from "wagmi";
import { appChain } from "@/config/chain";
import type { AppToken } from "@/config/tokens";
import { useAction } from "@/hooks/use-action";
import { useRecordActivity } from "@/hooks/use-recent-activity";
import { useRefreshHiddenBalances } from "@/hooks/use-refresh-hidden-balances";
import { formatAmount } from "@/lib/amount";
import { NoWalletError } from "@/lib/errors";
import { sendCopy } from "../copy";

export interface SendPlan {
  token: AppToken;
  amount: bigint;
  to: Address;
}

export interface SendOutcome extends SendPlan {
  receipt: Hash;
}

export function sendDoneLabel(outcome: SendOutcome) {
  return sendCopy.sent(formatAmount(outcome.amount, outcome.token.decimals), outcome.token.symbol);
}

export function useSend(token: AppToken | null, onDone?: (outcome: SendOutcome) => void) {
  const connection = useConnection();
  const refreshHidden = useRefreshHiddenBalances();
  const recordActivity = useRecordActivity();
  const account =
    connection.status === "connected" && connection.chainId === appChain.id
      ? connection.address
      : undefined;
  const transfer = useConfidentialTransfer({ address: token?.confidentialAddress ?? zeroAddress });

  return useAction({
    id: "send",
    working: sendCopy.sending,
    confirmInWallet: sendCopy.confirmInWallet,
    run: async (report, plan: SendPlan): Promise<SendOutcome> => {
      if (!account) throw new NoWalletError();
      const owner = account;
      report("preparing");
      const result = await transfer.mutateAsync({
        to: plan.to,
        amount: plan.amount,
        onEncryptComplete: () => report("confirming"),
        onTransferSubmitted: () => report("sending"),
      });
      await Promise.all([
        refreshHidden([plan.token]),
        recordActivity(owner, {
          kind: "send",
          hash: result.txHash,
          time: Math.floor(Date.now() / 1000),
          tokens: [plan.token],
          amount: plan.amount,
          to: plan.to,
        }),
      ]);
      return { ...plan, receipt: result.txHash };
    },
    onDone: (outcome) => onDone?.(outcome),
  });
}
