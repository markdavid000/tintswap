import {
  BaseError,
  ContractFunctionRevertedError,
  InsufficientFundsError,
  encodeErrorResult,
  zeroAddress,
} from "viem";
import type * as Contracts from "@tintswap/contracts";
import type * as Viem from "viem";
import { english, generateMnemonic } from "viem/accounts";
import { tintProofsAbi } from "@tintswap/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const PROOFS = "0x1111111111111111111111111111111111111111";
const HOLDER = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const ANSWER = `0x${"ab".repeat(32)}` as const;
const MNEMONIC = generateMnemonic(english);

const chain = vi.hoisted(() => ({
  mnemonic: null as string | null,
  proofs: null as string | null,
  read: vi.fn(),
  simulate: vi.fn(),
  write: vi.fn(),
  wait: vi.fn(),
  reveal: vi.fn(),
}));

vi.mock("@/config/server-env", () => ({
  relayerMnemonic: () => chain.mnemonic,
  bscRpcUrl: () => undefined,
}));
vi.mock("@tintswap/contracts", async (original) => {
  const real = await original<typeof Contracts>();
  return {
    ...real,
    bscTestnetDeployment: {
      ...real.bscTestnetDeployment,
      get proofs() {
        return chain.proofs;
      },
    },
  };
});
vi.mock("viem", async (original) => {
  const real = await original<typeof Viem>();
  return {
    ...real,
    createPublicClient: () => ({
      readContract: chain.read,
      simulateContract: chain.simulate,
      waitForTransactionReceipt: chain.wait,
    }),
    createWalletClient: () => ({ writeContract: chain.write }),
  };
});
vi.mock("./proof-reveal.server", () => ({ revealAnswer: chain.reveal }));

const { checkProofs, waitingProofIds, REVEAL_WINDOW_MS } = await import("./proofs.server");

function proof(overrides: Partial<{ holder: string; finalized: boolean }> = {}) {
  return {
    holder: HOLDER,
    token: PROOFS,
    threshold: 1_000_000_000n,
    provenAt: 1_800_000_000n,
    checkedAt: 0n,
    finalized: false,
    result: false,
    answer: ANSWER,
    ...overrides,
  };
}

function refusal(errorName: "AlreadyFinalized" | "UnknownProof") {
  return new BaseError("wrapped", {
    cause: new ContractFunctionRevertedError({
      abi: tintProofsAbi,
      functionName: "finalize",
      data: encodeErrorResult({ abi: tintProofsAbi, errorName, args: [1n] }),
    }),
  });
}

describe("checkProofs", () => {
  beforeEach(() => {
    chain.mnemonic = MNEMONIC;
    chain.proofs = PROOFS;
    for (const mock of [chain.read, chain.simulate, chain.write, chain.wait, chain.reveal]) {
      mock.mockReset();
    }
    chain.simulate.mockImplementation(async (request: unknown) => ({ request }));
    chain.write.mockResolvedValue("0xfeed");
    chain.wait.mockResolvedValue({ status: "success" });
  });

  afterEach(() => vi.useRealTimers());

  it("is unavailable without the server wallet or before the proofs address is set", async () => {
    chain.mnemonic = null;
    expect(await checkProofs([1n])).toBeNull();
    expect(await waitingProofIds()).toBeNull();
    chain.mnemonic = MNEMONIC;
    chain.proofs = null;
    expect(await checkProofs([1n])).toBeNull();
    expect(await waitingProofIds()).toBeNull();
    expect(chain.read).not.toHaveBeenCalled();
  });

  it("reveals the yes or no publicly and submits it with its proof", async () => {
    chain.read.mockResolvedValue(proof());
    chain.reveal.mockResolvedValue({ result: true, decryptionProof: "0xcafe" });
    expect(await checkProofs([1n])).toEqual([
      { proofId: 1n, status: "checked", result: true, hash: "0xfeed" },
    ]);
    expect(chain.reveal).toHaveBeenCalledWith(ANSWER, expect.anything());
    expect(chain.simulate).toHaveBeenCalledWith(
      expect.objectContaining({
        address: PROOFS,
        functionName: "finalize",
        args: [1n, true, "0xcafe"],
      })
    );
    expect(chain.wait).toHaveBeenCalledWith({ hash: "0xfeed" });
  });

  it("skips unknown and already checked proofs without spending fees", async () => {
    chain.read.mockResolvedValueOnce(proof({ holder: zeroAddress }));
    chain.read.mockResolvedValueOnce(proof({ finalized: true }));
    expect(await checkProofs([8n, 9n])).toEqual([
      { proofId: 8n, status: "unknown" },
      { proofId: 9n, status: "already-checked" },
    ]);
    expect(chain.reveal).not.toHaveBeenCalled();
    expect(chain.write).not.toHaveBeenCalled();
  });

  it("treats a proof checked by someone else in the meantime as already checked", async () => {
    chain.read.mockResolvedValue(proof());
    chain.reveal.mockResolvedValue({ result: false, decryptionProof: "0xcafe" });
    chain.simulate.mockRejectedValueOnce(refusal("AlreadyFinalized"));
    chain.simulate.mockRejectedValueOnce(refusal("UnknownProof"));
    expect(await checkProofs([1n, 2n])).toEqual([
      { proofId: 1n, status: "already-checked" },
      { proofId: 2n, status: "unknown" },
    ]);
    expect(chain.write).not.toHaveBeenCalled();
  });

  it("retries the public answer for a while, then leaves the proof waiting", async () => {
    vi.useFakeTimers();
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    chain.read.mockResolvedValue(proof());
    chain.reveal.mockRejectedValue(new Error("not synced"));
    const pending = checkProofs([1n]);
    await vi.advanceTimersByTimeAsync(REVEAL_WINDOW_MS + 1_000);
    expect(await pending).toEqual([{ proofId: 1n, status: "waiting" }]);
    expect(chain.reveal.mock.calls.length).toBeGreaterThan(5);
    expect(chain.write).not.toHaveBeenCalled();
    logged.mockRestore();
  });

  it("succeeds once the public answer arrives after a lag", async () => {
    vi.useFakeTimers();
    chain.read.mockResolvedValue(proof());
    chain.reveal
      .mockRejectedValueOnce(new Error("not synced"))
      .mockResolvedValue({ result: true, decryptionProof: "0xcafe" });
    const pending = checkProofs([1n]);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(await pending).toEqual([
      { proofId: 1n, status: "checked", result: true, hash: "0xfeed" },
    ]);
  });

  it("fails loudly when the submission fails, and logs when fees ran out", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    chain.read.mockResolvedValue(proof());
    chain.reveal.mockResolvedValue({ result: true, decryptionProof: "0xcafe" });
    chain.simulate.mockRejectedValueOnce(
      new BaseError("wrapped", { cause: new InsufficientFundsError() })
    );
    await expect(checkProofs([1n])).rejects.toThrow();
    expect(logged).toHaveBeenCalled();
    chain.wait.mockResolvedValue({ status: "reverted" });
    await expect(checkProofs([1n])).rejects.toThrow(/failed/);
    logged.mockRestore();
  });

  it("checks at most ten proofs per request", async () => {
    chain.read.mockResolvedValue(proof({ finalized: true }));
    const ids = Array.from({ length: 12 }, (_, index) => BigInt(index + 1));
    expect(await checkProofs(ids)).toHaveLength(10);
  });

  it("does not check the same proof twice at once", async () => {
    let release: (value: unknown) => void = () => undefined;
    chain.read.mockImplementationOnce(
      () => new Promise((resolve) => (release = () => resolve(proof({ finalized: true }))))
    );
    const first = checkProofs([3n]);
    await Promise.resolve();
    expect(await checkProofs([3n])).toEqual([{ proofId: 3n, status: "busy" }]);
    release(undefined);
    expect(await first).toEqual([{ proofId: 3n, status: "already-checked" }]);
  });
});

describe("waitingProofIds", () => {
  it("lists the proofs waiting to be checked", async () => {
    chain.mnemonic = MNEMONIC;
    chain.proofs = PROOFS;
    chain.read.mockReset().mockResolvedValue([2n, 5n]);
    expect(await waitingProofIds()).toEqual([2n, 5n]);
    expect(chain.read).toHaveBeenCalledWith(
      expect.objectContaining({ address: PROOFS, functionName: "pendingProofs" })
    );
  });
});
