"use client";

import { useConnect, useConnectors, useDisconnect } from "wagmi";
import { appChain } from "@/config/chain";
import { requestFeeDrip } from "@/lib/fee-drip";
import { GUEST_CONNECTOR_ID } from "@/lib/guest-connector";
import { forgetGuestKey, hasGuestKey } from "@/lib/guest-key";
import { notify } from "@/lib/notify";
import { useAction } from "./use-action";

export interface GuestCopy {
  starting: string;
  started: string;
  funded: string;
  unfunded: string;
  forgetting: string;
  forgotten: string;
}

type GuestStart = "returning" | "funded" | "unfunded";

const START_ID = "guest-start";

async function fundNewAccount(address: `0x${string}`): Promise<GuestStart> {
  try {
    const reply = await requestFeeDrip(address);
    return reply.kind === "sent" ? "funded" : "unfunded";
  } catch (error) {
    console.error("Free test BNB for the new test account failed.", error);
    return "unfunded";
  }
}

export function useGuestAccount(copy: GuestCopy) {
  const connectors = useConnectors();
  const { mutateAsync: connectAsync } = useConnect();
  const { mutateAsync: disconnectAsync } = useDisconnect();

  const start = useAction({
    id: START_ID,
    working: copy.starting,
    confirmInWallet: copy.starting,
    done: copy.started,
    run: async (): Promise<GuestStart> => {
      const connector = connectors.find((candidate) => candidate.id === GUEST_CONNECTOR_ID);
      if (!connector) throw new Error("The test account connector is missing.");
      const isNew = !hasGuestKey();
      const { accounts } = await connectAsync({ connector, chainId: appChain.id });
      const [address] = accounts;
      if (!isNew || !address) return "returning";
      return fundNewAccount(address);
    },
    onDone: (outcome) => {
      if (outcome === "funded") notify.success(copy.funded, { id: START_ID });
      if (outcome === "unfunded") notify.info(copy.unfunded, { id: START_ID });
    },
  });

  const forget = useAction({
    id: "guest-forget",
    working: copy.forgetting,
    confirmInWallet: copy.forgetting,
    done: copy.forgotten,
    run: async () => {
      await disconnectAsync({});
      forgetGuestKey();
    },
  });

  return {
    starting: start.working,
    start: start.start,
    forgetting: forget.working,
    forget: forget.start,
  };
}
