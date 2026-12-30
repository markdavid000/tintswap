import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const CONTRACTS = [
  ["TintFaucet", "tintFaucetAbi"],
  ["TintSwapPool", "tintSwapPoolAbi"],
  ["TintPrices", "tintPricesAbi"],
  ["tokens/ConfidentialToken", "confidentialTokenAbi"],
  ["BnbShield", "bnbShieldAbi"],
  ["interfaces/IWBNB", "wbnbAbi"],
  ["TintPlans", "tintPlansAbi"],
  ["TintLimitOrders", "tintLimitOrdersAbi"],
  ["TintProofs", "tintProofsAbi"],
];
const OUTPUT = "exports/abis.ts";

const body = CONTRACTS.map(([contract, name]) => {
  const file = contract.split("/").at(-1);
  const artifact = JSON.parse(
    readFileSync(`artifacts/contracts/${contract}.sol/${file}.json`, "utf8")
  );
  return `export const ${name} = ${JSON.stringify(artifact.abi)} as const;\n`;
}).join("\n");

writeFileSync(OUTPUT, body);
execFileSync("prettier", ["--write", OUTPUT], { stdio: "inherit" });
