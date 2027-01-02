import { upgrades } from "@openzeppelin/hardhat-upgrades/viem";
import hre from "hardhat";

const connection = await hre.network.create();
const api = await upgrades(hre, connection);

for (const name of [
  "TintPrices",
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
