import type { PublicClient, WalletClient } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";

const ANSWER = `0x${"cd".repeat(32)}` as const;

const sdk = vi.hoisted(() => ({ decrypt: vi.fn(), configs: [] as unknown[] }));

vi.mock("@zama-fhe/sdk", () => ({
  ZamaSDK: class {
    decryption = { decryptPublicValues: sdk.decrypt };
    constructor(config: unknown) {
      sdk.configs.push(config);
    }
  },
}));
vi.mock("@zama-fhe/sdk/viem", () => ({ createConfig: (params: unknown) => params }));
vi.mock("@zama-fhe/sdk/node", () => ({ node: () => ({ type: "node" }) }));

const { revealAnswer } = await import("./proof-reveal.server");

const clients = {
  publicClient: {} as PublicClient,
  walletClient: {} as WalletClient,
};

describe("revealAnswer", () => {
  beforeEach(() => {
    sdk.decrypt.mockReset();
    sdk.configs.length = 0;
  });

  it("asks for the public answer with its proof through the server transport", async () => {
    sdk.decrypt.mockResolvedValue({
      clearValues: { [ANSWER]: true },
      abiEncodedClearValues: "0x01",
      decryptionProof: "0xbeef",
    });
    expect(await revealAnswer(ANSWER, clients)).toEqual({
      result: true,
      decryptionProof: "0xbeef",
    });
    expect(sdk.decrypt).toHaveBeenCalledWith([ANSWER]);
    expect(sdk.configs[0]).toMatchObject({ relayers: { 97: { type: "node" } } });
  });

  it("reads a numeric yes or no", async () => {
    sdk.decrypt.mockResolvedValue({ clearValues: { [ANSWER]: 0n }, decryptionProof: "0x01" });
    expect((await revealAnswer(ANSWER, clients)).result).toBe(false);
  });

  it("refuses an answer that is not a yes or no", async () => {
    sdk.decrypt.mockResolvedValue({ clearValues: { [ANSWER]: 5n }, decryptionProof: "0x01" });
    await expect(revealAnswer(ANSWER, clients)).rejects.toThrow(/yes or no/);
    sdk.decrypt.mockResolvedValue({ clearValues: {}, decryptionProof: "0x01" });
    await expect(revealAnswer(ANSWER, clients)).rejects.toThrow(/yes or no/);
  });
});
