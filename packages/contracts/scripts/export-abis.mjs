import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const CONTRACTS = [["TintFaucet", "tintFaucetAbi"]];
const OUTPUT = "exports/abis.ts";

const body = CONTRACTS.map(([contract, name]) => {
  const artifact = JSON.parse(
    readFileSync(`artifacts/contracts/${contract}.sol/${contract}.json`, "utf8")
  );
  return `export const ${name} = ${JSON.stringify(artifact.abi)} as const;\n`;
}).join("\n");

writeFileSync(OUTPUT, body);
execFileSync("prettier", ["--write", OUTPUT], { stdio: "inherit" });
