"use client";

import {
  type QueryClient,
  type QueryKey,
  type UseQueryOptions,
  type UseQueryResult,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { ZamaSDK } from "@zama-fhe/sdk";
import type { QueryFactoryOptions } from "@zama-fhe/sdk/query";
import { useEffect, useSyncExternalStore } from "react";
import type { Address } from "viem";
import { type ZamaRuntime, useZama } from "./use-zama-loader";

type WalletAccount = ReturnType<NonNullable<ZamaSDK["signer"]>["walletAccount"]["getSnapshot"]>;

type Options<TData, TKey extends QueryKey> = QueryFactoryOptions<TData, Error, TData, TKey>;

interface QueryToggle {
  enabled?: boolean;
}

function flag(value: unknown, fallback: boolean): boolean {
  return value === undefined ? fallback : value !== false;
}

function noSubscription() {
  return () => undefined;
}

function useWalletAccount(runtime: ZamaRuntime | null): WalletAccount | undefined {
  return useSyncExternalStore(
    runtime ? runtime.watchAccount : noSubscription,
    () => runtime?.sdk.signer?.walletAccount.getSnapshot(),
    () => undefined
  );
}

function useZamaQuery<TData, TKey extends QueryKey>(
  name: string,
  build: (runtime: ZamaRuntime, walletAccount: WalletAccount | undefined) => Options<TData, TKey>,
  enabled: (built: Options<TData, TKey>) => boolean
): UseQueryResult<TData, Error> {
  const zama = useZama();
  const walletAccount = useWalletAccount(zama.runtime);
  const runtime = zama.runtime;
  const loadError = zama.error;
  const built = runtime ? build(runtime, walletAccount) : null;
  let options: UseQueryOptions<TData, Error, TData, QueryKey>;
  if (runtime && built) {
    options = {
      queryKey: built.queryKey,
      queryFn: (context) => built.queryFn({ ...context, queryKey: built.queryKey }),
      enabled: enabled(built),
      staleTime: typeof built.staleTime === "function" ? undefined : built.staleTime,
      gcTime: built.gcTime,
      refetchOnMount: typeof built.refetchOnMount === "function" ? undefined : built.refetchOnMount,
      queryKeyHashFn: runtime.query.hashFn,
    };
  } else {
    options = {
      queryKey: ["tintswap.zama", name, zama.status],
      queryFn:
        zama.status === "failed"
          ? async () => {
              await zama.load();
              throw loadError;
            }
          : skipToken,
      retry: false,
    };
  }
  return useQuery(options);
}

function useZamaMutation<TVariables, TData>(
  run: (runtime: ZamaRuntime, variables: TVariables, client: QueryClient) => Promise<TData>
) {
  const zama = useZama();
  const client = useQueryClient();
  return useMutation<TData, Error, TVariables>({
    mutationFn: async (variables) => run(await zama.load(), variables, client),
  });
}

export function useLoadZamaSdk() {
  const zama = useZama();
  return async () => (await zama.load()).sdk;
}

export function useConfidentialBalance(
  params: { address: Address; account?: Address },
  options?: QueryToggle
) {
  return useZamaQuery(
    "confidentialBalance",
    (runtime, walletAccount) =>
      runtime.query.confidentialBalanceQueryOptions(
        runtime.sdk.createToken(params.address),
        { tokenAddress: params.address, account: params.account },
        { walletAccount }
      ),
    (built) => flag(built.enabled, false) && (options?.enabled ?? true)
  );
}

export function useConfidentialBalances(
  params: { addresses: readonly Address[]; account?: Address },
  options?: QueryToggle
) {
  return useZamaQuery(
    "confidentialBalances",
    (runtime, walletAccount) =>
      runtime.query.confidentialBalancesQueryOptions(
        params.addresses.map((address) => runtime.sdk.createToken(address)),
        { account: params.account },
        { walletAccount }
      ),
    (built) => flag(built.enabled, false) && (options?.enabled ?? true)
  );
}

export function useHasPermit(params: { contractAddresses: Address[] }, options?: QueryToggle) {
  return useZamaQuery(
    "hasPermit",
    (runtime, walletAccount) =>
      runtime.query.hasPermitQueryOptions(runtime.sdk, params, { walletAccount }),
    (built) => flag(built.enabled, true) && (options?.enabled ?? true)
  );
}

export function usePendingUnshield(tokenAddress: Address, options?: QueryToggle) {
  return useZamaQuery(
    "pendingUnshield",
    (runtime) => runtime.query.pendingUnshieldQueryOptions(runtime.sdk, tokenAddress),
    (built) => flag(built.enabled, true) && (options?.enabled ?? true)
  );
}

export function useDelegationStatus(params: {
  contractAddress: Address | undefined;
  delegatorAddress?: Address;
  delegateAddress?: Address;
}) {
  return useZamaQuery(
    "delegationStatus",
    (runtime) => runtime.query.delegationStatusQueryOptions(runtime.sdk, params),
    (built) => flag(built.enabled, true)
  );
}

export function useDecryptValues(
  inputs: { encryptedValue: `0x${string}`; contractAddress: Address }[],
  options?: QueryToggle
) {
  return useZamaQuery(
    "decryptValues",
    (runtime, walletAccount) =>
      runtime.query.decryptValuesQueryOptions(runtime.sdk, inputs, { walletAccount }),
    (built) => flag(built.enabled, false) && (options?.enabled ?? false)
  );
}

export function useEncrypt() {
  return useZamaMutation((runtime, variables: Parameters<ZamaSDK["encrypt"]>[0]) =>
    runtime.query.encryptMutationOptions(runtime.sdk).mutationFn(variables)
  );
}

export function useGrantPermit() {
  return useZamaMutation(async (runtime, contracts: Address[], client) => {
    await runtime.query.grantPermitMutationOptions(runtime.sdk).mutationFn(contracts);
    client.removeQueries({ queryKey: runtime.query.zamaQueryKeys.hasPermit.all });
  });
}

export function useRevokePermits() {
  return useZamaMutation(async (runtime, contracts: Address[], client) => {
    await runtime.query.revokePermitsMutationOptions(runtime.sdk).mutationFn(contracts);
    client.removeQueries({ queryKey: runtime.query.zamaQueryKeys.hasPermit.all });
    client.removeQueries({ queryKey: runtime.query.zamaQueryKeys.decryption.all });
  });
}

type TransferParams = Parameters<
  ReturnType<ZamaRuntime["query"]["confidentialTransferMutationOptions"]>["mutationFn"]
>[0];

export function useConfidentialTransfer(params: { address: Address }) {
  return useZamaMutation(async (runtime, variables: TransferParams, client) => {
    const token = runtime.sdk.createToken(params.address);
    const result = await runtime.query
      .confidentialTransferMutationOptions(token)
      .mutationFn(variables);
    runtime.query.invalidateAfterTransfer(client, token.address);
    return result;
  });
}

type ShieldParams = Parameters<
  ReturnType<ZamaRuntime["query"]["shieldMutationOptions"]>["mutationFn"]
>[0];

export function useShield(params: { address: Address }) {
  return useZamaMutation(async (runtime, variables: ShieldParams, client) => {
    const token = runtime.sdk.createWrappedToken(params.address);
    const result = await runtime.query.shieldMutationOptions(token).mutationFn(variables);
    runtime.query.invalidateAfterShield(client, token.address);
    return result;
  });
}

async function settleUnshield<TData>(
  runtime: ZamaRuntime,
  client: QueryClient,
  address: Address,
  work: Promise<TData>
): Promise<TData> {
  try {
    const result = await work;
    runtime.query.invalidateAfterUnshield(client, address);
    return result;
  } catch (reason) {
    runtime.query.invalidateAfterUnshieldError(client, address, reason);
    throw reason;
  }
}

type UnshieldParams = Parameters<
  ReturnType<ZamaRuntime["query"]["unshieldMutationOptions"]>["mutationFn"]
>[0];

export function useUnshield(tokenAddress: Address) {
  return useZamaMutation(async (runtime, variables: UnshieldParams, client) => {
    const token = runtime.sdk.createWrappedToken(tokenAddress);
    return settleUnshield(
      runtime,
      client,
      token.address,
      runtime.query.unshieldMutationOptions(token).mutationFn(variables)
    );
  });
}

type ResumeParams = Parameters<
  ReturnType<ZamaRuntime["query"]["resumeUnshieldMutationOptions"]>["mutationFn"]
>[0];

export function useResumeUnshield(tokenAddress: Address) {
  return useZamaMutation(async (runtime, variables: ResumeParams, client) => {
    const token = runtime.sdk.createWrappedToken(tokenAddress);
    return settleUnshield(
      runtime,
      client,
      token.address,
      runtime.query.resumeUnshieldMutationOptions(token).mutationFn(variables)
    );
  });
}

type DelegatedDecryptParams = Parameters<
  ReturnType<ZamaRuntime["query"]["delegatedDecryptValuesMutationOptions"]>["mutationFn"]
>[0];

export function useDelegatedDecryptValues() {
  const zama = useZama();
  const mutation = useZamaMutation((runtime, variables: DelegatedDecryptParams) =>
    runtime.query.delegatedDecryptValuesMutationOptions(runtime.sdk).mutationFn(variables)
  );
  const runtime = zama.runtime;
  const { reset } = mutation;
  useEffect(() => {
    if (!runtime) return;
    return runtime.watchAccount(({ previous }) => {
      if (previous) reset();
    });
  }, [runtime, reset]);
  return mutation;
}

type DelegateParams = Parameters<
  ReturnType<ZamaRuntime["query"]["delegateDecryptionMutationOptions"]>["mutationFn"]
>[0];

export function useDelegateDecryption(contractAddress: Address) {
  return useZamaMutation(async (runtime, variables: DelegateParams, client) => {
    const result = await runtime.query
      .delegateDecryptionMutationOptions(runtime.sdk, contractAddress)
      .mutationFn(variables);
    void client.invalidateQueries({ queryKey: runtime.query.zamaQueryKeys.delegationStatus.all });
    return result;
  });
}

type RevokeDelegationParams = Parameters<
  ReturnType<ZamaRuntime["query"]["revokeDelegationMutationOptions"]>["mutationFn"]
>[0];

export function useRevokeDelegation(contractAddress: Address) {
  return useZamaMutation(async (runtime, variables: RevokeDelegationParams, client) => {
    const result = await runtime.query
      .revokeDelegationMutationOptions(runtime.sdk, contractAddress)
      .mutationFn(variables);
    void client.invalidateQueries({ queryKey: runtime.query.zamaQueryKeys.delegationStatus.all });
    return result;
  });
}
