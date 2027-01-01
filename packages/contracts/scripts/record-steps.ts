import { type PublicClient, parseUnits, toHex } from "viem";
import { PYTH_MAX_AGE, type PriceSource } from "../config/tokens.js";

type Address = `0x${string}`;

export interface StepRecord {
  configured: string[];
}

export interface PriceWriter {
  write: {
    setFixedSource: (args: readonly [Address, bigint]) => Promise<Address>;
    setPythSource: (args: readonly [Address, Address, bigint]) => Promise<Address>;
  };
}

type ReceiptReader = Pick<PublicClient, "waitForTransactionReceipt">;

export function receiptWaiter(publicClient: ReceiptReader) {
  return async function wait(hash: Address) {
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") throw new Error(`Transaction ${hash} failed`);
  };
}

export function recordSteps(publicClient: ReceiptReader, record: StepRecord, save: () => void) {
  const wait = receiptWaiter(publicClient);

  async function step(name: string, run: () => Promise<void>) {
    if (record.configured.includes(name)) return;
    await run();
    record.configured.push(name);
    save();
    console.log(`done: ${name}`);
  }

  async function setPrice(prices: PriceWriter, token: Address, source: PriceSource) {
    if (source.kind === "fixed")
      await wait(await prices.write.setFixedSource([token, parseUnits(source.usd, 8)]));
    if (source.kind === "pyth")
      await wait(
        await prices.write.setPythSource([token, toHex(source.proId, { size: 32 }), PYTH_MAX_AGE])
      );
  }

  return { wait, step, setPrice };
}
