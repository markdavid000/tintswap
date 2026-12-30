import { upgrades } from "@openzeppelin/hardhat-upgrades/viem";
import hre from "hardhat";
import { BSC_TESTNET } from "../config/networks.js";

const connection = await hre.network.create();
const api = await upgrades(hre, connection);

await api.deployImplementation("TintPrices", {
  kind: "uups",
  constructorArgs: [BSC_TESTNET.pyth],
});
console.log("upgrade safe: TintPrices (uups)");
for (const name of [
  "TintFaucet",
  "BnbShield",
  "TintSwapPool",
  "TintPlans",
  "TintLimitOrders",
  "TintProofs",
] as const) {
  await api.validateImplementation(name, { kind: "uups" });
  console.log(`upgrade safe: ${name} (uups)`);
}
await api.validateImplementation("TestToken", { kind: "beacon" });
console.log("upgrade safe: TestToken (beacon)");
