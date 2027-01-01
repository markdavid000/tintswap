"use client";

import type { QueryClient } from "@tanstack/react-query";
import type { ZamaSDK } from "@zama-fhe/sdk";
import type { subscribeWalletAccountChanges } from "@zama-fhe/sdk/internal";
import type {
  confidentialBalanceQueryOptions,
  confidentialBalancesQueryOptions,
  confidentialTransferMutationOptions,
  decryptValuesQueryOptions,
  delegateDecryptionMutationOptions,
  delegatedDecryptValuesMutationOptions,
  delegationStatusQueryOptions,
  encryptMutationOptions,
  grantPermitMutationOptions,
  hashFn,
  hasPermitQueryOptions,
  invalidateAfterShield,
  invalidateAfterTransfer,
  invalidateAfterUnshield,
  invalidateAfterUnshieldError,
  invalidateWalletLifecycleQueries,
  pendingUnshieldQueryOptions,
  resumeUnshieldMutationOptions,
  revokeDelegationMutationOptions,
  revokePermitsMutationOptions,
  shieldMutationOptions,
  unshieldMutationOptions,
  zamaQueryKeys,
} from "@zama-fhe/sdk/query";
import { createContext, useContext, useEffect, useEffectEvent, useRef, useState } from "react";
import { useConnection } from "wagmi";

interface ZamaQueryTools {
  confidentialBalanceQueryOptions: typeof confidentialBalanceQueryOptions;
  confidentialBalancesQueryOptions: typeof confidentialBalancesQueryOptions;
  confidentialTransferMutationOptions: typeof confidentialTransferMutationOptions;
  decryptValuesQueryOptions: typeof decryptValuesQueryOptions;
  delegateDecryptionMutationOptions: typeof delegateDecryptionMutationOptions;
  delegatedDecryptValuesMutationOptions: typeof delegatedDecryptValuesMutationOptions;
  delegationStatusQueryOptions: typeof delegationStatusQueryOptions;
  encryptMutationOptions: typeof encryptMutationOptions;
  grantPermitMutationOptions: typeof grantPermitMutationOptions;
  hashFn: typeof hashFn;
  hasPermitQueryOptions: typeof hasPermitQueryOptions;
  invalidateAfterShield: typeof invalidateAfterShield;
  invalidateAfterTransfer: typeof invalidateAfterTransfer;
  invalidateAfterUnshield: typeof invalidateAfterUnshield;
  invalidateAfterUnshieldError: typeof invalidateAfterUnshieldError;
  invalidateWalletLifecycleQueries: typeof invalidateWalletLifecycleQueries;
  pendingUnshieldQueryOptions: typeof pendingUnshieldQueryOptions;
  resumeUnshieldMutationOptions: typeof resumeUnshieldMutationOptions;
  revokeDelegationMutationOptions: typeof revokeDelegationMutationOptions;
  revokePermitsMutationOptions: typeof revokePermitsMutationOptions;
  shieldMutationOptions: typeof shieldMutationOptions;
  unshieldMutationOptions: typeof unshieldMutationOptions;
  zamaQueryKeys: typeof zamaQueryKeys;
}

export type WalletAccountListener = Parameters<typeof subscribeWalletAccountChanges>[1];

export interface ZamaRuntime {
  sdk: ZamaSDK;
  query: ZamaQueryTools;
  watchAccount: (listener: WalletAccountListener) => () => void;
}

type ZamaStatus = "idle" | "loading" | "ready" | "failed";

export interface ZamaLoader {
  status: ZamaStatus;
  runtime: ZamaRuntime | null;
  error: Error | null;
  load: () => Promise<ZamaRuntime>;
}

export const ZamaContext = createContext<ZamaLoader | null>(null);

export function useZama(): ZamaLoader {
  const zama = useContext(ZamaContext);
  if (!zama) throw new Error("useZama must be used inside the app providers.");
  return zama;
}

type LoadState =
  | { status: "idle" | "loading" }
  | { status: "ready"; runtime: ZamaRuntime }
  | { status: "failed"; error: Error };

function asError(reason: unknown): Error {
  return reason instanceof Error ? reason : new Error(String(reason));
}

function warm(runtime: ZamaRuntime) {
  runtime.sdk.permits.warmTransportKeyPair().catch((reason: unknown) => {
    console.warn("Preparing the reveal key failed.", reason);
  });
}

export function useZamaLoader(
  create: () => Promise<ZamaRuntime>,
  queryClient: QueryClient
): ZamaLoader {
  const connection = useConnection();
  const [state, setState] = useState<LoadState>({ status: "idle" });
  const pending = useRef<Promise<ZamaRuntime> | null>(null);

  function load(): Promise<ZamaRuntime> {
    if (state.status === "ready") return Promise.resolve(state.runtime);
    if (pending.current) return pending.current;
    const promise = create().then(
      (runtime) => {
        setState({ status: "ready", runtime });
        return runtime;
      },
      (reason: unknown) => {
        pending.current = null;
        setState({ status: "failed", error: asError(reason) });
        throw reason;
      }
    );
    pending.current = promise;
    setState({ status: "loading" });
    return promise;
  }

  const startLoading = useEffectEvent(() => {
    load().catch((reason: unknown) => {
      console.warn("Loading the hidden balance tools failed.", reason);
    });
  });

  const wanted = connection.status === "connected" && state.status === "idle";
  useEffect(() => {
    if (wanted) startLoading();
  }, [wanted]);

  const runtime = state.status === "ready" ? state.runtime : null;
  useEffect(() => {
    if (!runtime) return;
    warm(runtime);
    const stop = runtime.watchAccount(({ previous }) => {
      if (previous) runtime.query.invalidateWalletLifecycleQueries(queryClient);
      warm(runtime);
    });
    return () => {
      stop();
      runtime.sdk.dispose();
    };
  }, [runtime, queryClient]);

  return {
    status: state.status,
    runtime,
    error: state.status === "failed" ? state.error : null,
    load,
  };
}
