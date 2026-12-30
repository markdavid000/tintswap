import { confidentialTokenAbi } from "@tintswap/contracts";
import { encodeAbiParameters, encodeEventTopics, type Log } from "viem";
import { describe, expect, it } from "vitest";
import { unshieldedAmount } from "./unshield";

const TOKEN = "0x1111111111111111111111111111111111111111";
const OTHER = "0x2222222222222222222222222222222222222222";
const ME = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const SOMEONE = "0x3333333333333333333333333333333333333333";

function finalized(address: `0x${string}`, receiver: `0x${string}`, amount: bigint): Log {
  return {
    address,
    topics: encodeEventTopics({
      abi: confidentialTokenAbi,
      eventName: "UnwrapFinalized",
      args: { receiver, unwrapRequestId: `0x${"ab".repeat(32)}` },
    }) as Log["topics"],
    data: encodeAbiParameters(
      [{ type: "bytes32" }, { type: "uint64" }],
      [`0x${"cd".repeat(32)}`, amount]
    ),
    blockHash: `0x${"00".repeat(32)}`,
    blockNumber: 1n,
    logIndex: 0,
    transactionHash: `0x${"11".repeat(32)}`,
    transactionIndex: 0,
    removed: false,
  };
}

describe("unshieldedAmount", () => {
  it("reads how much came out for me from this token", () => {
    const logs = [
      finalized(OTHER, ME, 9n),
      finalized(TOKEN, SOMEONE, 7n),
      finalized(TOKEN, ME, 1_500_000n),
    ];
    expect(unshieldedAmount(logs, TOKEN, ME)).toBe(1_500_000n);
  });

  it("answers null when the receipt has no finished unshield for me", () => {
    expect(unshieldedAmount([finalized(TOKEN, SOMEONE, 7n)], TOKEN, ME)).toBeNull();
  });
});
