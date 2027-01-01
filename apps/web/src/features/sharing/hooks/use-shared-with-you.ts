"use client";

import { useDelegatedDecryptValues, useDelegationStatus } from "@/hooks/use-zama";
import { WILDCARD_CONTRACT } from "@/config/zama";
import { useState } from "react";
import { type Address, type Hex, getAddress, isAddress, isAddressEqual } from "viem";
import type { AppToken } from "@/config/tokens";
import { useAction } from "@/hooks/use-action";
import { type BalanceCodes, useBalanceCodes } from "@/hooks/use-balance-codes";
import type { WalletState } from "@/hooks/use-wallet";
import { sharingCopy } from "../copy";
import { type AccessEnd, accessEnd } from "../lib/durations";

export type ReceivedButton =
  | "enter-address"
  | "bad-address"
  | "checking-wallet"
  | "connect"
  | "switch"
  | "self"
  | "checking"
  | "check-failed"
  | "no-access"
  | "reveal";

export type ReceivedAccess =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "failed"; retry: () => void }
  | { status: "none" }
  | { status: "active"; end: Exclude<AccessEnd, { kind: "none" }> };

interface Revealed {
  owner: Address;
  amounts: ReadonlyMap<string, bigint>;
}

interface RevealPlan {
  owner: Address;
  held: readonly { token: AppToken; code: Hex }[];
}

function readAccess(
  owner: Address | null,
  status: ReturnType<typeof useDelegationStatus>
): ReceivedAccess {
  if (!owner) return { status: "idle" };
  if (status.data === undefined) {
    return status.isError
      ? { status: "failed", retry: () => void status.refetch() }
      : { status: "checking" };
  }
  const end = accessEnd(status.data.expiryTimestamp);
  if (!status.data.isActive || end.kind === "none") return { status: "none" };
  return { status: "active", end };
}

function chooseButton(
  text: string,
  wallet: WalletState,
  access: ReceivedAccess,
  codes: BalanceCodes
): ReceivedButton {
  if (text === "") return "enter-address";
  if (!isAddress(text, { strict: false })) return "bad-address";
  if (wallet.status === "loading") return "checking-wallet";
  if (wallet.status === "disconnected") return "connect";
  if (wallet.status === "wrong-network") return "switch";
  if (isAddressEqual(wallet.address, text)) return "self";
  if (access.status === "failed") return "check-failed";
  if (access.status === "none") return "no-access";
  if (access.status !== "active" || codes.status !== "ready") return "checking";
  return "reveal";
}

export function useSharedWithYou(wallet: WalletState) {
  const [text, setText] = useState("");
  const [revealed, setRevealed] = useState<Revealed | null>(null);
  const typed = text.trim();
  const me = wallet.status === "connected" ? wallet.address : null;
  const owner =
    me && isAddress(typed, { strict: false }) && !isAddressEqual(me, typed)
      ? getAddress(typed)
      : null;
  const status = useDelegationStatus({
    contractAddress: owner ? WILDCARD_CONTRACT : undefined,
    delegatorAddress: owner ?? undefined,
    delegateAddress: me ?? undefined,
  });
  const access = readAccess(owner, status);
  const codes = useBalanceCodes(access.status === "active" ? owner : null);
  const { mutateAsync: delegatedReveal } = useDelegatedDecryptValues();
  const reveal = useAction({
    id: "shared-reveal",
    working: sharingCopy.received.revealing,
    confirmInWallet: sharingCopy.received.confirmInWallet,
    done: sharingCopy.received.revealed,
    run: async (report, plan: RevealPlan): Promise<Revealed> => {
      report("confirming");
      const values = await delegatedReveal({
        delegatorAddress: plan.owner,
        encryptedInputs: plan.held.map(({ token, code }) => ({
          encryptedValue: code,
          contractAddress: token.confidentialAddress,
        })),
      });
      const amounts = new Map<string, bigint>();
      for (const { token, code } of plan.held) {
        const value = values[code];
        if (typeof value !== "bigint") throw new Error(`No revealed amount for ${token.key}.`);
        amounts.set(token.key, value);
      }
      return { owner: plan.owner, amounts };
    },
    onDone: setRevealed,
  });
  const button = chooseButton(typed, wallet, access, codes);

  return {
    text,
    setText,
    owner,
    access,
    codes,
    revealed: revealed && owner && isAddressEqual(revealed.owner, owner) ? revealed.amounts : null,
    button,
    working: reveal.working,
    workingLabel: reveal.label,
    press: () => {
      if (access.status === "failed" && button === "check-failed") access.retry();
      else if (button === "reveal" && owner && codes.status === "ready") {
        reveal.start({ owner, held: codes.held });
      }
    },
  };
}
