import { describe, expect, it } from "vitest";
import { appTokens } from "./tokens";

describe("tokens", () => {
  it("each have a price chart", () => {
    expect(appTokens.filter((token) => !token.chartSymbol).map((token) => token.key)).toEqual([]);
  });
});
