"use client";

import { useGrantPermit, useHasPermit, useRevokePermits } from "@zama-fhe/react-sdk";
import { useConnection } from "wagmi";
import { appChain } from "@/config/chain";
import { appTokens } from "@/config/tokens";
import { revealCopy } from "@/lib/copy";
import { useAction } from "./use-action";

const HIDDEN_TOKENS = appTokens.map((token) => token.confidentialAddress);

type RevealPermitStatus = "unavailable" | "checking" | "needed" | "granted" | "failed";

export function useRevealPermit() {
  const connection = useConnection();
  const ready = connection.status === "connected" && connection.chainId === appChain.id;
  const has = useHasPermit({ contractAddresses: HIDDEN_TOKENS }, { enabled: ready });
  const { mutateAsync: grantPermit } = useGrantPermit();
  const { mutateAsync: revokePermits } = useRevokePermits();

  const grant = useAction({
    id: "reveal",
    working: revealCopy.working,
    confirmInWallet: revealCopy.confirmInWallet,
    done: revealCopy.done,
    run: async (report) => {
      report("confirming");
      await grantPermit(HIDDEN_TOKENS);
      await has.refetch();
    },
  });

  const hide = useAction({
    id: "reveal-hide",
    working: revealCopy.hiding,
    confirmInWallet: revealCopy.hiding,
    done: revealCopy.hidden,
    run: async () => {
      await revokePermits(HIDDEN_TOKENS);
      await has.refetch();
    },
  });

  let status: RevealPermitStatus;
  if (!ready) status = "unavailable";
  else if (has.isPlaceholderData) status = "checking";
  else if (has.data === true) status = "granted";
  else if (has.data === false) status = "needed";
  else if (has.isError) status = "failed";
  else status = "checking";

  return {
    status,
    grant: grant.start,
    granting: grant.working,
    hide: hide.start,
    retry: () => void has.refetch(),
  };
}
