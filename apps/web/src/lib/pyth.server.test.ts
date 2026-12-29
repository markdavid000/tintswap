import { describe, expect, it } from "vitest";
import { readSnapshot } from "./pyth.server";

const entry = (id: string, price: string, conf: string, expo: number, publishTime: number) => ({
  id,
  price: { price, conf, expo, publish_time: publishTime },
});

describe("readSnapshot", () => {
  it("keeps confident prices in 8 decimals and the signed updates", () => {
    const snapshot = readSnapshot({
      binary: { encoding: "hex", data: ["abcd", "not hex"] },
      parsed: [
        entry("16DAD5", "41234000", "8000", -5, 1798465347),
        entry("0xe62df6", "4877153545593", "999999999999", -8, 1798465347),
        entry("aa", "-5", "0", -8, 1),
        { id: "bad" },
      ],
    });
    expect(snapshot.prices).toEqual({
      "0x16dad5": { price: "41234000000", publishTime: 1798465347 },
    });
    expect(snapshot.updates).toEqual(["0xabcd"]);
  });

  it("returns nothing for an unexpected answer", () => {
    expect(readSnapshot(null)).toEqual({ prices: {}, updates: [] });
    expect(readSnapshot({ binary: { data: "x" }, parsed: "x" })).toEqual({
      prices: {},
      updates: [],
    });
  });
});
