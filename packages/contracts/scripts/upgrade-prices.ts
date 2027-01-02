import { readFileSync } from "node:fs";
import { upgrades } from "@openzeppelin/hardhat-upgrades/viem";
import hre from "hardhat";
import { getAddress, isAddress } from "viem";
import { deploymentFile } from "../config/networks.js";

type Address = `0x${string}`;

const PRICES_VERSION = "1.4.0";
type Deployment = { prices: Address };

const signerInput = process.env.PRICE_SIGNER_ADDRESS;
if (!signerInput || !isAddress(signerInput)) {
  throw new Error(
    "Set PRICE_SIGNER_ADDRESS to the price signer's address (pnpm --filter @tintswap/contracts wallet:price-signer prints one)."
  );
}
const signer = getAddress(signerInput);
const dryRun = process.env.DRY_RUN === "1";

const connection = await hre.network.create();
const api = await upgrades(hre, connection);
const publicClient = await connection.viem.getPublicClient();
const [owner] = await connection.viem.getWalletClients();
const record = JSON.parse(
  readFileSync(deploymentFile(connection.networkName), "utf8")
) as Deployment;
const prices = await connection.viem.getContractAt("TintPrices", record.prices);

const currentOwner = await prices.read.owner();
if (currentOwner.toLowerCase() !== owner.account.address.toLowerCase()) {
  throw new Error(`The price contract belongs to ${currentOwner}, not ${owner.account.address}.`);
}

const currentVersion = await prices.read.version();
if (currentVersion !== PRICES_VERSION) {
  console.log(`plan: upgrade prices ${currentVersion} -> ${PRICES_VERSION} with signer ${signer}`);
  if (!dryRun) {
    await api.upgradeProxy(record.prices, "TintPrices", {
      kind: "uups",
      call: { fn: "initializeSignedPrices", args: [signer] },
    });
    console.log("done: prices upgraded");
  }
} else if ((await prices.read.priceSigner()).toLowerCase() !== signer.toLowerCase()) {
  console.log(`plan: set price signer to ${signer}`);
  if (!dryRun) {
    const hash = await prices.write.setPriceSigner([signer]);
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") throw new Error(`Setting the signer failed in ${hash}.`);
    console.log("done: price signer set");
  }
}

if (dryRun) {
  console.log("dry run: nothing was sent.");
} else {
  console.log(`prices version: ${await prices.read.version()}`);
  console.log(`price signer: ${await prices.read.priceSigner()}`);
  console.log("Next: pnpm --filter @tintswap/contracts use-signed-prices:bsc-testnet");
}
