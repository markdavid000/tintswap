import { describe, expect, it, vi } from "vitest";
import { proFeedIds, readProUpdate, readSnapshot } from "./pyth.server";

vi.mock("@tintswap/contracts", async (importOriginal) => {
  const { withBnbChainDeployment } = await import("@/config/bnb-chain-deployment.testing");
  return withBnbChainDeployment(await importOriginal());
});

const entry = (id: string, price: string, conf: string, expo: number, publishTime: number) => ({
  id,
  price: { price, conf, expo, publish_time: publishTime },
});

describe("readSnapshot", () => {
  it("keeps confident prices and their confidence in 8 decimals", () => {
    const snapshot = readSnapshot({
      binary: { encoding: "hex", data: ["abcd"] },
      parsed: [
        entry("16DAD5", "41234000", "8000", -5, 1798465347),
        entry("0xe62df6", "4877153545593", "999999999999", -8, 1798465347),
        entry("aa", "-5", "0", -8, 1),
        { id: "bad" },
      ],
    });
    expect(snapshot).toEqual({
      "0x16dad5": { price: "41234000000", confidence: "8000000", publishTime: 1798465347 },
    });
  });

  it("returns nothing for an unexpected answer", () => {
    expect(readSnapshot(null)).toEqual({});
    expect(readSnapshot({ parsed: "x" })).toEqual({});
  });
});

describe("readProUpdate", () => {
  it("takes the signed update for the chain, with or without its prefix", () => {
    expect(readProUpdate({ evm: { encoding: "hex", data: "2a22999a" } })).toBe("0x2a22999a");
    expect(readProUpdate({ evm: { encoding: "hex", data: "0x2a22999a" } })).toBe("0x2a22999a");
  });

  it("refuses an answer without a readable update", () => {
    for (const body of [null, {}, { evm: null }, { evm: { data: 5 } }, { evm: { data: "xyz" } }]) {
      expect(() => readProUpdate(body)).toThrow("The price service sent no update.");
    }
  });
});

describe("proFeedIds", () => {
  it("finds the Pyth Pro id for each live price id it knows, once even when two tokens share it", () => {
    expect(
      proFeedIds([
        "0xE62DF6C8B4A85FE1A67DB44DC12DE5DB330F7AC66B72DC658AFEDF0F4A415B43",
        "0x16dad506d7db8da01c87581c87ca897a012a153557d4d578c3b9c9e1bc0632f1",
        "0x01",
      ])
    ).toEqual([1, 1435]);
  });
});
