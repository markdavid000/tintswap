"use client";

import { useConnect, useConnection, useConnectors, useDisconnect, useSwitchChain } from "wagmi";
import { appChain } from "@/config/chain";
import { useAction } from "./use-action";

export interface WalletOption {
  id: string;
  name: string;
  icon: string | null;
}

export type WalletState =
  | { status: "loading" }
  | { status: "disconnected" }
  | { status: "wrong-network"; address: `0x${string}` }
  | { status: "connected"; address: `0x${string}` };

const GENERIC_WALLET_ID = "injected";

interface WalletCopy {
  browserWallet: string;
  connecting: string;
  switching: string;
  confirmInWallet: string;
}

export function useWallet(copy: WalletCopy) {
  const connection = useConnection();
  const connectors = useConnectors();
  const { mutateAsync: connectAsync } = useConnect();
  const { mutateAsync: switchAsync } = useSwitchChain();
  const { mutate: disconnect } = useDisconnect();

  const connect = useAction({
    id: "wallet-connect",
    working: copy.connecting,
    confirmInWallet: copy.confirmInWallet,
    run: async (report, id: string) => {
      const connector = connectors.find((candidate) => candidate.id === id);
      if (!connector) throw new Error(`No wallet ${id}.`);
      report("confirming");
      await connectAsync({ connector, chainId: appChain.id });
    },
  });

  const switchNetwork = useAction({
    id: "wallet-switch",
    working: copy.switching,
    confirmInWallet: copy.confirmInWallet,
    run: async (report) => {
      report("confirming");
      await switchAsync({ chainId: appChain.id });
    },
  });

  const discovered = connectors.filter((connector) => connector.id !== GENERIC_WALLET_ID);
  const wallets: WalletOption[] = (discovered.length > 0 ? discovered : connectors).map(
    (connector) => ({
      id: connector.id,
      name: connector.id === GENERIC_WALLET_ID ? copy.browserWallet : connector.name,
      icon: connector.icon ?? null,
    })
  );

  let state: WalletState;
  if (connection.status === "connecting" || connection.status === "reconnecting") {
    state = { status: "loading" };
  } else if (connection.status === "connected" && connection.address) {
    state =
      connection.chainId === appChain.id
        ? { status: "connected", address: connection.address }
        : { status: "wrong-network", address: connection.address };
  } else {
    state = { status: "disconnected" };
  }

  return {
    state,
    wallets,
    connecting: connect.working,
    connect: connect.start,
    switching: switchNetwork.working,
    switchNetwork: switchNetwork.start,
    disconnect: () => disconnect({}),
  };
}
