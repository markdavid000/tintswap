import type hre from "hardhat";
import { erc20Abi } from "viem";
import { OFFICIAL_TOKENS, type OfficialTokenConfig } from "../config/tokens.js";
import { receiptWaiter } from "./record-steps.js";

type Address = `0x${string}`;
type Connection = Awaited<ReturnType<typeof hre.network.create>>;

export interface OfficialSeedRecord {
  tokens: Record<string, { underlying: Address; confidential: Address } | undefined>;
  bnbPool?: Address;
}

export interface OfficialSeed {
  key: string;
  amount: bigint;
}

export async function seedOfficial(
  viem: Connection["viem"],
  record: OfficialSeedRecord,
  tokens: readonly OfficialTokenConfig[] = OFFICIAL_TOKENS
): Promise<OfficialSeed[]> {
  const pool = record.bnbPool;
  if (!pool) throw new Error("Deploy the BNB Chain pool before seeding it.");
  const publicClient = await viem.getPublicClient();
  const [owner] = await viem.getWalletClients();
  const seeded: OfficialSeed[] = [];
  const wait = receiptWaiter(publicClient);

  for (const token of tokens) {
    const addresses = record.tokens[token.key];
    if (!addresses) throw new Error(`${token.key} has no hidden version deployed yet.`);
    const wrapper = await viem.getContractAt("ConfidentialToken", addresses.confidential);
    const held = await publicClient.readContract({
      address: addresses.underlying,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [owner.account.address],
    });
    const amount = held - (held % (await wrapper.read.rate()));
    if (amount === 0n) continue;
    await wait(
      await owner.writeContract({
        address: addresses.underlying,
        abi: erc20Abi,
        functionName: "approve",
        args: [addresses.confidential, amount],
      })
    );
    await wait(await wrapper.write.wrap([pool, amount]));
    seeded.push({ key: token.key, amount });
  }
  return seeded;
}
