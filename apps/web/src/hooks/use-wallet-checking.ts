"use client";

import { useSyncExternalStore } from "react";
import { useConfig, useConnection } from "wagmi";
import { isWalletSessionSettled, subscribeWalletSession } from "@/lib/wallet-session";

export function useWalletChecking(): boolean {
  const config = useConfig();
  const connection = useConnection();
  const settled = useSyncExternalStore(
    (listener) => subscribeWalletSession(config, listener),
    () => isWalletSessionSettled(config),
    () => false
  );
  return !settled || connection.status === "connecting" || connection.status === "reconnecting";
}
