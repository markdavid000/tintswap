import type * as viem from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";

const node = vi.hoisted(() => ({
  latest: 151_400_123n,
  request: vi.fn(),
  getBlockNumber: vi.fn(),
}));

vi.mock("viem", async (original) => ({
  ...(await original<typeof viem>()),
  createPublicClient: () => ({ request: node.request, getBlockNumber: node.getBlockNumber }),
}));

const { fetchActivityLogs } = await import("./activity-logs");

const USER = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const HOLE = 151_391_000n;

function rpcLog(block: bigint) {
  return {
    address: "0x3bdfc31745f58be4528f7854279be1cb0af54c41",
    topics: [],
    data: "0x",
    blockHash: `0x${"0".repeat(64)}`,
    blockNumber: `0x${block.toString(16)}`,
    transactionHash: `0x${"1".repeat(64)}`,
    transactionIndex: "0x0",
    logIndex: "0x0",
    removed: false,
  };
}

describe("fetchActivityLogs", () => {
  beforeEach(() => {
    window.localStorage.clear();
    node.getBlockNumber.mockResolvedValue(node.latest);
    node.request.mockReset();
    node.request.mockImplementation(
      async ({ params: [range] }: { params: [{ fromBlock: string; toBlock: string }] }) => {
        const from = BigInt(range.fromBlock);
        const to = BigInt(range.toBlock);
        if (from <= HOLE && HOLE <= to && to - from > 2_000n) throw new Error("pruned");
        if (from <= HOLE && HOLE <= to) throw new Error("pruned");
        return from === 151_390_000n ? [rpcLog(151_390_500n)] : [];
      }
    );
  });

  it("reads the last two days in pieces, steps around a hole, and keeps only settled whole pieces", async () => {
    const logs = await fetchActivityLogs(USER);
    expect(logs.map((log) => log.blockNumber)).toEqual([151_390_500n]);
    const first = node.request.mock.calls.length;
    const cached = JSON.parse(
      window.localStorage.getItem(`tintswap:history:${USER.toLowerCase()}`) ?? "{}"
    ) as Record<string, unknown>;
    expect(cached["151390000"]).toBeUndefined();
    expect(cached["151380000"]).toEqual([]);
    expect(cached["151400000"]).toBeUndefined();

    node.request.mockClear();
    await fetchActivityLogs(USER);
    const again = node.request.mock.calls.length;
    expect(again).toBeLessThan(first);
    expect(again).toBe(1 + 2 + 9 + 2);
  });

  it("fails when a whole piece can't be read at all", async () => {
    node.request.mockRejectedValue(new Error("down"));
    await expect(fetchActivityLogs(USER)).rejects.toThrow("down");
  });
});
