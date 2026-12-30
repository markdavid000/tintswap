"use client";

import { useDelegateDecryption } from "@zama-fhe/react-sdk";
import { WILDCARD_CONTRACT } from "@zama-fhe/sdk";
import type { Address } from "viem";
import { useAction } from "@/hooks/use-action";
import { notify } from "@/lib/notify";
import { sharingCopy } from "../copy";
import { type ShareDuration, formatEnd, shareEndDate } from "../lib/durations";

export interface SharePlan {
  delegate: Address;
  duration: ShareDuration;
}

const ID = "share-grant";

export function useGrantAccess(onShared: (delegate: Address) => void) {
  const { mutateAsync: delegate } = useDelegateDecryption(WILDCARD_CONTRACT);

  return useAction({
    id: ID,
    working: sharingCopy.give.sharing,
    confirmInWallet: sharingCopy.give.confirmInWallet,
    run: async (report, plan: SharePlan) => {
      const until = shareEndDate(plan.duration, Date.now());
      report("confirming");
      await delegate({ delegateAddress: plan.delegate, expirationDate: until });
      return { delegate: plan.delegate, until };
    },
    onDone: (outcome) => {
      onShared(outcome.delegate);
      notify.success(sharingCopy.give.shared(formatEnd(outcome.until)), { id: ID });
    },
  });
}
