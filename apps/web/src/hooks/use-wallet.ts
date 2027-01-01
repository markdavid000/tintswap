"use client";

import { useConnect, useConnection, useConnectors, useDisconnect, useSwitchChain } from "wagmi";
import { appChain } from "@/config/chain";
import { GUEST_CONNECTOR_ID } from "@/lib/guest-connector";
import { useAction } from "./use-action";
import { type GuestCopy, useGuestAccount } from "./use-guest-account";
import { useWalletChecking } from "./use-wallet-checking";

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
  guestAccount: string;
  connecting: string;
  connected: string;
  switching: string;
  switched: string;
  disconnecting: string;
  disconnected: string;
  confirmInWallet: string;
  guest: GuestCopy;
}

export function useWallet(copy: WalletCopy) {
  const connection = useConnection();
  const checking = useWalletChecking();
  const connectors = useConnectors();
  const { mutateAsync: connectAsync } = useConnect();
  const { mutateAsync: switchAsync } = useSwitchChain();
  const { mutateAsync: disconnectAsync } = useDisconnect();
  const guest = useGuestAccount(copy.guest);

  const connect = useAction({
    id: "wallet-connect",
    working: copy.connecting,
    confirmInWallet: copy.confirmInWallet,
    done: copy.connected,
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
    done: copy.switched,
    run: async (report) => {
      report("confirming");
      await switchAsync({ chainId: appChain.id });
    },
  });

  const disconnect = useAction({
    id: "wallet-disconnect",
    working: copy.disconnecting,
    confirmInWallet: copy.confirmInWallet,
    done: copy.disconnected,
    run: async () => {
      await disconnectAsync({});
    },
  });

  const real = connectors.filter((connector) => connector.id !== GUEST_CONNECTOR_ID);
  const discovered = real.filter((connector) => connector.id !== GENERIC_WALLET_ID);
  const wallets: WalletOption[] = (discovered.length > 0 ? discovered : real).map((connector) => ({
    id: connector.id,
    name: connector.id === GENERIC_WALLET_ID ? copy.browserWallet : connector.name,
    icon: connector.icon ?? null,
  }));

  let state: WalletState;
  if (checking) {
    state = { status: "loading" };
  } else if (connection.status === "connected" && connection.address) {
    state =
      connection.chainId === appChain.id
        ? { status: "connected", address: connection.address }
        : { status: "wrong-network", address: connection.address };
  } else {
    state = { status: "disconnected" };
  }

  const isGuest = connection.connector?.id === GUEST_CONNECTOR_ID;
  const activeWallet = connection.connector
    ? {
        name: isGuest ? copy.guestAccount : connection.connector.name,
        icon: connection.connector.icon ?? null,
      }
    : null;

  return {
    state,
    activeWallet,
    isGuest,
    wallets,
    connecting: connect.working || guest.starting,
    connect: (id: string) => (id === GUEST_CONNECTOR_ID ? guest.start() : connect.start(id)),
    forgettingGuest: guest.forgetting,
    forgetGuest: guest.forget,
    switching: switchNetwork.working,
    switchNetwork: switchNetwork.start,
    disconnecting: disconnect.working,
    disconnect: disconnect.start,
  };
}
