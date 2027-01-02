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

const BSC_MAINNET_RPC_URLS: readonly string[] = [
  "https://bsc-rpc.publicnode.com",
  "https://bsc-dataseed.bnbchain.org",
  "https://bsc-dataseed2.bnbchain.org",
  "https://bsc-dataseed1.defibit.io",
  "https://1rpc.io/bnb",
];

export function bscMainnetRpcUrls(): readonly string[] {
  const listed = (process.env.BSC_MAINNET_RPC_URLS ?? "")
    .split(",")
    .map((url) => url.trim())
    .filter((url) => url.length > 0);
  return listed.length > 0 ? listed : BSC_MAINNET_RPC_URLS;
}

export function priceSignerKey(): `0x${string}` | null {
  const key = process.env.PRICE_SIGNER_PRIVATE_KEY;
  if (!key) return null;
  if (!/^0x[0-9a-fA-F]{64}$/.test(key))
    throw new Error("PRICE_SIGNER_PRIVATE_KEY is not a private key.");
  return key as `0x${string}`;
}
