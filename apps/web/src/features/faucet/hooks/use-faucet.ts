"use client";

import { bscTestnetDeployment, tintFaucetAbi } from "@tintswap/contracts";
import { useState } from "react";
import { type Address, type Hash, zeroAddress } from "viem";
import { useBalance, useConfig, useReadContracts } from "wagmi";
import {
  estimateFeesPerGas,
  getBalance,
  simulateContract,
  waitForTransactionReceipt,
  writeContract,
} from "wagmi/actions";
import { sharedCopy } from "@/components/shared/copy";
import { appTokens, type AppToken } from "@/config/tokens";
import { useAction, type ActionStep } from "@/hooks/use-action";
import { useRecordActivity, useRefreshActivity } from "@/hooks/use-recent-activity";
import { useRefreshHiddenBalances } from "@/hooks/use-refresh-hidden-balances";
import { useWallet } from "@/hooks/use-wallet";
import { FeeDripUnavailableError, NoWalletError, RefusedError } from "@/lib/errors";
import { faucetCopy } from "../copy";
import { claimState, feeTopUp, type ClaimState, type FeeTopUp } from "../lib/faucet";
import { requestFeeDrip } from "@/lib/fee-drip";
import { useNow } from "@/hooks/use-now";

export type FaucetMode = "hidden" | "visible";

type RowState = { kind: "loading" } | ClaimState;

export interface FaucetRow {
  token: AppToken;
  drop: bigint;
  state: RowState;
  selected: boolean;
}

export type FaucetBar =
  | { kind: "connect"; count: number }
  | { kind: "switch"; count: number }
  | { kind: "claim"; count: number };

const FAUCET = bscTestnetDeployment.faucet;

type FaucetCall =
  | { functionName: "claim" | "claimConfidential"; args: readonly [Address] }
  | { functionName: "claimMany"; args: readonly [readonly Address[], boolean] }
  | { functionName: "claimFeeDrip"; args: readonly [] };
const REFRESH_MS = 60_000;

function current<T>(reading: { data?: T; isPlaceholderData: boolean }): T | undefined {
  return reading.isPlaceholderData ? undefined : reading.data;
}

const faucetTokens = appTokens.flatMap((token) =>
  token.drop === null ? [] : [{ token, drop: token.drop }]
);

export function useFaucet() {
  const config = useConfig();
  const wallet = useWallet(sharedCopy.wallet);
  const now = useNow();
  const [mode, setMode] = useState<FaucetMode>("hidden");
  const [connectOpen, setConnectOpen] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<readonly string[]>([]);

  const account = wallet.state.status === "connected" ? wallet.state.address : undefined;
  const query = {
    enabled: account !== undefined,
    refetchInterval: REFRESH_MS,
  };

  const nextClaims = useReadContracts({
    contracts: faucetTokens.map(({ token }) => ({
      address: FAUCET,
      abi: tintFaucetAbi,
      functionName: "nextClaimAt" as const,
      args: [account ?? zeroAddress, token.address],
    })),
    allowFailure: false,
    query,
  });

  const drip = useReadContracts({
    contracts: [
      {
        address: FAUCET,
        abi: tintFaucetAbi,
        functionName: "feeDripUsed",
        args: [account ?? zeroAddress],
      },
      { address: FAUCET, abi: tintFaucetAbi, functionName: "feeDrip" },
    ],
    allowFailure: false,
    query,
  });

  const walletBalance = useBalance({ address: account, query });
  const faucetBalance = useBalance({
    address: FAUCET,
    query: { enabled: account !== undefined, refetchInterval: REFRESH_MS },
  });

  const refreshBalances = useRefreshHiddenBalances();
  const refreshActivity = useRefreshActivity();
  const recordActivity = useRecordActivity();

  async function send(report: (step: ActionStep) => void, call: FaucetCall): Promise<Hash> {
    if (!account) throw new NoWalletError();
    const { maxFeePerGas, maxPriorityFeePerGas } = await estimateFeesPerGas(config);
    const fees = { maxFeePerGas, maxPriorityFeePerGas };
    const base = { address: FAUCET, abi: tintFaucetAbi, account, type: "eip1559" } as const;
    let hash: Hash;
    if (call.functionName === "claimMany") {
      const checked = { ...base, functionName: "claimMany", args: call.args } as const;
      await simulateContract(config, checked);
      report("confirming");
      hash = await writeContract(config, { ...checked, ...fees });
    } else if (call.functionName === "claimFeeDrip") {
      const checked = { ...base, functionName: "claimFeeDrip" } as const;
      await simulateContract(config, checked);
      report("confirming");
      hash = await writeContract(config, { ...checked, ...fees });
    } else {
      const checked = { ...base, functionName: call.functionName, args: call.args } as const;
      await simulateContract(config, checked);
      report("confirming");
      hash = await writeContract(config, { ...checked, ...fees });
    }
    report("sending");
    const receipt = await waitForTransactionReceipt(config, { hash });
    if (receipt.status !== "success") throw new Error(`Faucet request ${hash} did not go through.`);
    return hash;
  }

  const claim = useAction({
    id: "faucet-claim",
    working: faucetCopy.claiming,
    confirmInWallet: faucetCopy.confirmInWallet,
    done: mode === "hidden" ? faucetCopy.claimedHidden : faucetCopy.claimed,
    run: async (report, tokens: readonly AppToken[]) => {
      if (!account) throw new NoWalletError();
      const hidden = mode === "hidden";
      const [only] = tokens;
      const hash =
        tokens.length === 1 && only
          ? await send(report, {
              functionName: hidden ? "claimConfidential" : "claim",
              args: [only.address],
            })
          : await send(report, {
              functionName: "claimMany",
              args: [tokens.map((token) => token.address), hidden],
            });
      await Promise.all([
        hidden ? refreshBalances(tokens) : Promise.resolve(),
        recordActivity(account, {
          kind: "claim",
          hash,
          time: Math.floor(Date.now() / 1000),
          hidden,
          tokens: [...tokens],
        }),
      ]);
    },
    onDone: () => {
      setSelectedKeys([]);
      void nextClaims.refetch();
      void walletBalance.refetch();
    },
  });

  const topUp = useAction({
    id: "faucet-fee",
    working: faucetCopy.fee.sending,
    confirmInWallet: faucetCopy.confirmInWallet,
    done: faucetCopy.fee.sent,
    run: async (report) => {
      if (!account) throw new NoWalletError();
      report("sending");
      const reply = await requestFeeDrip(account);
      if (reply.kind === "sent") return;
      if (reply.kind === "refused") throw new RefusedError(reply.errorName);
      const fresh = await getBalance(config, { address: account });
      if (fresh.value === 0n) throw new FeeDripUnavailableError();
      await send(report, { functionName: "claimFeeDrip", args: [] });
    },
    onDone: () => {
      void drip.refetch();
      void walletBalance.refetch();
      void faucetBalance.refetch();
      void refreshActivity();
    },
  });

  const claimTimes = current(nextClaims);
  const dripReading = current(drip);
  const walletReading = current(walletBalance);
  const faucetReading = current(faucetBalance);

  const rows: FaucetRow[] = faucetTokens.map(({ token, drop }, index) => {
    const nextAt = claimTimes?.[index];
    const state: RowState =
      account === undefined && wallet.state.status !== "loading"
        ? { kind: "ready" }
        : nextAt === undefined || now === 0n
          ? { kind: "loading" }
          : claimState(nextAt, now);
    return {
      token,
      drop,
      state,
      selected: state.kind === "ready" && selectedKeys.includes(token.key),
    };
  });
  const ready = rows.filter((row) => row.state.kind === "ready").map((row) => row.token);
  const selected = rows.filter((row) => row.selected).map((row) => row.token);
  const loading =
    wallet.state.status === "loading" || rows.some((row) => row.state.kind === "loading");

  let bar: FaucetBar | null = null;
  const count = selected.length;
  if (count > 0) {
    if (wallet.state.status === "disconnected") bar = { kind: "connect", count };
    else if (wallet.state.status === "wrong-network") bar = { kind: "switch", count };
    else if (wallet.state.status === "connected") bar = { kind: "claim", count };
  }

  let fee: FeeTopUp | "loading" = "loading";
  const [used, settings] = dripReading ?? [];
  if (account === undefined) fee = "hidden";
  else if (used !== undefined && settings && walletReading && faucetReading) {
    const [amount, dailyCap, maxRecipientBalance, drippedToday] = settings;
    fee = feeTopUp({
      used,
      wallet: walletReading.value,
      faucet: faucetReading.value,
      amount,
      dailyCap,
      maxRecipientBalance,
      drippedToday,
    });
  }

  function toggle(token: AppToken) {
    if (!ready.some((item) => item.key === token.key)) return;
    setSelectedKeys((keys) =>
      keys.includes(token.key) ? keys.filter((key) => key !== token.key) : [...keys, token.key]
    );
  }

  function press() {
    if (!bar) return;
    if (bar.kind === "connect") setConnectOpen(true);
    else if (bar.kind === "switch") wallet.switchNetwork();
    else claim.start(selected);
  }

  return {
    wallet,
    connectOpen,
    setConnectOpen,
    mode,
    setMode,
    rows,
    loading,
    readyCount: ready.length,
    bar,
    toggle,
    selectReady: () => setSelectedKeys(ready.map((token) => token.key)),
    clearSelection: () => setSelectedKeys([]),
    claiming: claim.working,
    claimLabel: claim.label,
    press,
    fee,
    feeAmount: settings?.[0] ?? null,
    toppingUp: topUp.working,
    topUp: topUp.start,
  };
}
