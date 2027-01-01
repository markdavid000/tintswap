export const HERMES_URL = "https://hermes.pyth.network";
export const PYTH_PRO_URL = "https://pyth-lazer.dourolabs.app/v1/latest_price";
export const PYTH_HISTORY_URL = "https://pyth.dourolabs.app/v1/fixed_rate@200ms/history";

export function pythApiKey(): string {
  const key = process.env.PYTH_API_KEY;
  if (!key) throw new Error("PYTH_API_KEY is not set.");
  return key;
}

export function relayerMnemonic(): string | null {
  return process.env.RELAYER_MNEMONIC || null;
}

export function bscRpcUrl(): string | undefined {
  return process.env.BSC_TESTNET_RPC_URL || undefined;
}

export const NODEREAL_BSC_TESTNET_URL = "https://bsc-testnet.nodereal.io/v1";

export function noderealApiKey(): string | null {
  return process.env.NODEREAL_API_KEY || null;
}
