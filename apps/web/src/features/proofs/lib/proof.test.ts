import { tintProofsAbi } from "@tintswap/contracts";
import { type Log, encodeAbiParameters, encodeEventTopics, pad, zeroAddress } from "viem";
import { describe, expect, it } from "vitest";
import { appTokens, findToken } from "@/config/tokens";
import { type RawProof, parseProofId, proofIdFromLogs, proofPath, toProofView } from "./proof";

const usdt = findToken("USDT");
if (!usdt) throw new Error("USDT is missing.");

const PROOFS = "0x1111111111111111111111111111111111111111" as const;
const HOLDER = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77" as const;

function raw(overrides: Partial<RawProof> = {}): RawProof {
  return {
    holder: HOLDER,
    token: usdt?.confidentialAddress ?? zeroAddress,
    threshold: 1_000_000_000n,
    provenAt: 1_800_000_000n,
    checkedAt: 0n,
    finalized: false,
    result: false,
    answer: pad("0xab"),
    ...overrides,
  };
}

function requested(address: `0x${string}`, proofId: bigint): Log {
  return {
    address,
    topics: encodeEventTopics({
      abi: tintProofsAbi,
      eventName: "ProofRequested",
      args: { proofId, holder: HOLDER, token: usdt?.confidentialAddress ?? zeroAddress },
    }),
    data: encodeAbiParameters([{ type: "uint64" }, { type: "bytes32" }], [5n, pad("0xab")]),
    blockHash: null,
    blockNumber: null,
    logIndex: null,
    transactionHash: null,
    transactionIndex: null,
    removed: false,
  } as Log;
}

describe("toProofView", () => {
  it("shows a proof still waiting to be checked", () => {
    expect(toProofView(3n, raw(), appTokens)).toEqual({
      id: 3n,
      holder: HOLDER,
      token: usdt,
      threshold: 1_000_000_000n,
      createdAt: 1_800_000_000,
      checkedAt: null,
      verdict: "waiting",
    });
  });

  it("shows the checked yes or no with when it was checked", () => {
    const yes = toProofView(
      1n,
      raw({ finalized: true, result: true, checkedAt: 1_800_000_060n }),
      appTokens
    );
    expect(yes?.verdict).toBe("yes");
    expect(yes?.checkedAt).toBe(1_800_000_060);
    expect(toProofView(1n, raw({ finalized: true, result: false }), appTokens)?.verdict).toBe("no");
  });

  it("finds nothing for an empty slot or a token TintSwap doesn't list", () => {
    expect(toProofView(1n, raw({ holder: zeroAddress }), appTokens)).toBeNull();
    expect(toProofView(1n, raw({ token: PROOFS }), appTokens)).toBeNull();
  });
});

describe("parseProofId", () => {
  it("accepts only positive whole numbers", () => {
    expect(parseProofId("42")).toBe(42n);
    for (const text of ["", "0", "-1", "1.5", "0x10", "abc", "1".repeat(21)]) {
      expect(parseProofId(text)).toBeNull();
    }
  });
});

describe("proofIdFromLogs", () => {
  it("reads the new proof's number from the receipt, ignoring other addresses", () => {
    expect(proofIdFromLogs([requested(HOLDER, 9n), requested(PROOFS, 7n)], PROOFS)).toBe(7n);
    expect(proofIdFromLogs([requested(HOLDER, 9n)], PROOFS)).toBeNull();
  });
});

describe("proofPath", () => {
  it("links to the public page", () => {
    expect(proofPath(12n)).toBe("/proof/12");
  });
});
