import { decodeAbiParameters, pad } from "viem";
import { describe, expect, it } from "vitest";
import {
  encodeOrderTerms,
  encodePlanTerms,
  expectedOut,
  formatPrice,
  pairPrice,
  shiftPrice,
  sideFromCode,
} from "./terms";

const BTC_HIDDEN = "0xcdfa0c3bF681e60aDAaE4b711d76Ebe743174cc1";

describe("order and plan terms", () => {
  it("encodes order terms in the order the orders book decodes them", () => {
    const data = encodeOrderTerms({
      limitPrice: pad("0x0b"),
      tokenOut: BTC_HIDDEN,
      expiresAt: 100n,
      side: "sell",
      proof: "0x1234",
    });
    const [terms] = decodeAbiParameters(
      [
        {
          type: "tuple",
          components: [
            { name: "limitPrice", type: "bytes32" },
            { name: "tokenOut", type: "address" },
            { name: "expiresAt", type: "uint64" },
            { name: "side", type: "uint8" },
            { name: "proof", type: "bytes" },
          ],
        },
      ],
      data
    );
    expect(terms).toEqual({
      limitPrice: pad("0x0b"),
      tokenOut: BTC_HIDDEN,
      expiresAt: 100n,
      side: 0,
      proof: "0x1234",
    });
  });

  it("encodes plan terms in the order the plans book decodes them", () => {
    const data = encodePlanTerms({
      tokenOut: BTC_HIDDEN,
      interval: 3_600n,
      endsAt: 200n,
      amountPerRun: pad("0x0c"),
      proof: "0x99",
    });
    const [terms] = decodeAbiParameters(
      [
        {
          type: "tuple",
          components: [
            { name: "tokenOut", type: "address" },
            { name: "interval", type: "uint64" },
            { name: "endsAt", type: "uint64" },
            { name: "amountPerRun", type: "bytes32" },
            { name: "proof", type: "bytes" },
          ],
        },
      ],
      data
    );
    expect(terms).toEqual({
      tokenOut: BTC_HIDDEN,
      interval: 3_600n,
      endsAt: 200n,
      amountPerRun: pad("0x0c"),
      proof: "0x99",
    });
  });

  it("reads the side code back", () => {
    expect(sideFromCode(0)).toBe("sell");
    expect(sideFromCode(1)).toBe("buy");
  });

  it("prices one base token in quote tokens with 8 decimals", () => {
    expect(pairPrice(5_000_000_000_000n, 100_000_000n)).toBe(5_000_000_000_000n);
    expect(pairPrice(100_000_000n, 5_000_000_000_000n)).toBe(2_000n);
  });

  it("shifts a price by whole percents", () => {
    expect(shiftPrice(10_000n, 5)).toBe(10_500n);
    expect(shiftPrice(10_000n, -10)).toBe(9_000n);
  });

  it("estimates what a filled order brings in", () => {
    expect(
      expectedOut({
        amount: 50_000_000n,
        limitPrice: 5_000_000_000_000n,
        side: "sell",
        sellDecimals: 6,
        buyDecimals: 6,
      })
    ).toBe(2_500_000_000_000n);
    expect(
      expectedOut({
        amount: 1_000_000_000n,
        limitPrice: 4_500_000_000_000n,
        side: "buy",
        sellDecimals: 6,
        buyDecimals: 6,
      })
    ).toBe(22_222n);
    expect(
      expectedOut({ amount: 1n, limitPrice: 0n, side: "buy", sellDecimals: 6, buyDecimals: 6 })
    ).toBe(0n);
  });

  it("shows prices with 2 decimals above one and 8 below", () => {
    expect(formatPrice(9_512_345_000_000n)).toBe("95,123.45");
    expect(formatPrice(100_000_000n)).toBe("1");
    expect(formatPrice(1_050n)).toBe("0.0000105");
  });
});
