import { readFileSync } from "node:fs";
import { createPublicClient, createWalletClient, http } from "viem";
import { mnemonicToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { deploymentFile } from "../config/networks.js";
import { TOKENS } from "../config/tokens.js";
import { runKeeper } from "./keeper-run.js";
import { proUpdateFetcher } from "./pyth-pro.js";

type Address = `0x${string}`;
type Deployment = {
  chainId: number;
  owner?: Address;
  pool: Address;
  plans?: Address;
  limitOrders?: Address;
  proofs?: Address;
  tokens: Record<string, { confidential: Address }>;
};

const mnemonic = process.env.KEEPER_MNEMONIC;
const rpcUrl = process.env.BSC_TESTNET_RPC_URL;
const pythApiKey = process.env.PYTH_API_KEY;
const proofsUrl = process.env.PROOFS_FINALIZE_URL;
if (!mnemonic || !rpcUrl || !pythApiKey) {
  throw new Error("Set KEEPER_MNEMONIC, BSC_TESTNET_RPC_URL and PYTH_API_KEY.");
}

const record = JSON.parse(readFileSync(deploymentFile("bscTestnet"), "utf8")) as Deployment;
if (record.chainId !== bscTestnet.id)
  throw new Error("The deployment record is not for BSC testnet.");
const account = mnemonicToAccount(mnemonic);
if (record.owner && account.address.toLowerCase() === record.owner.toLowerCase()) {
  throw new Error("KEEPER_MNEMONIC is the owner wallet. Use a separate keeper wallet.");
}

const feeds: Record<string, number> = {};
for (const token of TOKENS) {
  const deployed = record.tokens[token.key];
  if (token.price.kind === "pyth" && deployed) {
    feeds[deployed.confidential.toLowerCase()] = token.price.proId;
  }
}

const transport = http(rpcUrl);
const publicClient = createPublicClient({ chain: bscTestnet, transport });
const wallet = createWalletClient({ account, chain: bscTestnet, transport });
console.log(`keeper wallet: ${account.address}`);

const report = await runKeeper(
  publicClient,
  wallet,
  {
    pool: record.pool,
    plans: record.plans ?? null,
    limitOrders: record.limitOrders ?? null,
    proofs: record.proofs ?? null,
    feeds,
  },
  {
    fetchUpdate: proUpdateFetcher(pythApiKey),
    finalizeProofs: proofsUrl
      ? async (proofIds) => {
          const response = await fetch(proofsUrl, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ proofIds: proofIds.map(String) }),
          });
          if (!response.ok) throw new Error(`The proofs route answered ${response.status}.`);
        }
      : null,
  }
);
if (report.failures.length > 0) {
  throw new Error(`${report.failures.length} keeper jobs failed:\n${report.failures.join("\n")}`);
}
