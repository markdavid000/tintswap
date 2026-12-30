import { readFileSync } from "node:fs";
import {
  createPublicClient,
  createWalletClient,
  getAddress,
  http,
  isAddress,
  parseAbi,
  zeroAddress,
} from "viem";
import { mnemonicToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { deploymentFile } from "../config/networks.js";
import { runTopUp } from "./top-up-run.js";

type Address = `0x${string}`;
type Deployment = {
  chainId: number;
  owner?: Address;
  faucet: Address;
  pool: Address;
  tokens: Record<string, { underlying: Address; confidential: Address }>;
};

const mnemonic = process.env.TOP_UP_MNEMONIC;
const rpcUrl = process.env.BSC_TESTNET_RPC_URL;
if (!mnemonic || !rpcUrl) {
  throw new Error("Set TOP_UP_MNEMONIC and BSC_TESTNET_RPC_URL.");
}

const keeperInput = process.env.KEEPER_ADDRESS;
if (keeperInput && !isAddress(keeperInput)) throw new Error("KEEPER_ADDRESS is not an address.");
const keeper = keeperInput ? getAddress(keeperInput) : null;

const record = JSON.parse(readFileSync(deploymentFile("bscTestnet"), "utf8")) as Deployment;
if (record.chainId !== bscTestnet.id)
  throw new Error("The deployment record is not for BSC testnet.");
const account = mnemonicToAccount(mnemonic);
if (record.owner && account.address.toLowerCase() === record.owner.toLowerCase()) {
  throw new Error(
    "TOP_UP_MNEMONIC is the owner wallet. Use the funding wallet; the owner key stays offline."
  );
}

const transport = http(rpcUrl);
const publicClient = createPublicClient({ chain: bscTestnet, transport });
const wallet = createWalletClient({ account, chain: bscTestnet, transport });
console.log(`funding wallet: ${account.address}`);
const FAUCET = parseAbi([
  "function version() view returns (string)",
  "function relayer() view returns (address)",
]);
const faucetVersion = await publicClient.readContract({
  address: record.faucet,
  abi: FAUCET,
  functionName: "version",
});
const relayer =
  faucetVersion === "1.0.0"
    ? zeroAddress
    : await publicClient.readContract({
        address: record.faucet,
        abi: FAUCET,
        functionName: "relayer",
      });
await runTopUp(publicClient, wallet, {
  faucet: record.faucet,
  pool: record.pool,
  relayer: relayer === zeroAddress ? null : relayer,
  keeper,
  wbnb: record.tokens.BNB.underlying,
  cwbnb: record.tokens.BNB.confidential,
});
