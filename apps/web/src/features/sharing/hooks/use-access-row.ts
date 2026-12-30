"use client";

import { useDelegationStatus, useRevokeDelegation } from "@zama-fhe/react-sdk";
import { WILDCARD_CONTRACT } from "@zama-fhe/sdk";
import type { Address } from "viem";
import { useAction } from "@/hooks/use-action";
import { sharingCopy } from "../copy";
import { type AccessEnd, accessEnd } from "../lib/durations";

type AccessState =
  | { status: "loading" }
  | { status: "failed"; retry: () => void }
  | { status: "active"; end: Exclude<AccessEnd, { kind: "none" }> }
  | { status: "ended"; on: Date }
  | { status: "none" };

export function useAccessRow(owner: Address, delegate: Address, onRemoved: () => void) {
  const status = useDelegationStatus({
    contractAddress: WILDCARD_CONTRACT,
    delegatorAddress: owner,
    delegateAddress: delegate,
  });
  const { mutateAsync: revokeDelegation } = useRevokeDelegation(WILDCARD_CONTRACT);
  const revoke = useAction({
    id: `share-revoke-${delegate}`,
    working: sharingCopy.access.removing,
    confirmInWallet: sharingCopy.give.confirmInWallet,
    done: sharingCopy.access.removed,
    run: async (report) => {
      report("confirming");
      await revokeDelegation({ delegateAddress: delegate });
    },
    onDone: onRemoved,
  });

  let state: AccessState;
  if (status.data === undefined) {
    state = status.isError
      ? { status: "failed", retry: () => void status.refetch() }
      : { status: "loading" };
  } else {
    const end = accessEnd(status.data.expiryTimestamp);
    if (end.kind === "none") state = { status: "none" };
    else if (end.kind === "at" && !status.data.isActive) state = { status: "ended", on: end.date };
    else state = { status: "active", end };
  }

  return { state, revoke: revoke.start, removing: revoke.working, removingLabel: revoke.label };
}
