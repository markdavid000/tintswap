import { createConfig } from "@zama-fhe/react-sdk/wagmi";
import { ZamaSDK } from "@zama-fhe/sdk";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import { subscribeWalletAccountChanges } from "@zama-fhe/sdk/internal";
import {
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
import { web } from "@zama-fhe/sdk/web";
import type { Config } from "wagmi";
import type { ZamaRuntime } from "@/hooks/use-zama-loader";

const REVEAL_DAYS = 365;

export function createZamaRuntime(wagmiConfig: Config): ZamaRuntime {
  const sdk = new ZamaSDK(
    createConfig({
      chains: [bscTestnet],
      wagmiConfig,
      relayers: { [bscTestnet.id]: web() },
      runtime: { singleThread: true },
      permitTTL: REVEAL_DAYS,
      transportKeyPairTTL: REVEAL_DAYS * 24 * 60 * 60,
    })
  );
  return {
    sdk,
    watchAccount: (listener) => subscribeWalletAccountChanges(sdk, listener),
    query: {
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
    },
  };
}
