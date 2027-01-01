import { describe, expect, it } from "vitest";
import { initialSwapForm, swapFormReducer } from "./swap-form";

describe("swap form", () => {
  const start = initialSwapForm("USDT", "BTC");

  it("swaps sides when the same token is picked on both", () => {
    expect(swapFormReducer(start, { type: "pick", side: "buy", token: "USDT" })).toMatchObject({
      sell: "BTC",
      buy: "USDT",
    });
    expect(swapFormReducer(start, { type: "pick", side: "sell", token: "ETH" })).toMatchObject({
      sell: "ETH",
      buy: "BTC",
    });
  });

  it("clears the other side when a pick starts a new group", () => {
    expect(
      swapFormReducer(start, { type: "pick", side: "buy", token: "BSC_BTCB", alone: true })
    ).toMatchObject({ sell: null, buy: "BSC_BTCB" });
    expect(
      swapFormReducer(start, { type: "pick", side: "sell", token: "BSC_USDT", alone: true })
    ).toMatchObject({ sell: "BSC_USDT", buy: null });
  });

  it("flips tokens and keeps the typed amount on the side it belongs to", () => {
    const typed = swapFormReducer(start, { type: "type", side: "sell", amount: "10" });
    expect(swapFormReducer(typed, { type: "flip" })).toMatchObject({
      sell: "BTC",
      buy: "USDT",
      amount: "10",
      edited: "buy",
    });
  });

  it("keeps slippage and deadline inside safe limits", () => {
    expect(swapFormReducer(start, { type: "slippage", bps: 100n }).slippageBps).toBe(100n);
    expect(swapFormReducer(start, { type: "slippage", bps: 0n }).slippageBps).toBe(50n);
    expect(swapFormReducer(start, { type: "slippage", bps: 5_001n }).slippageBps).toBe(50n);
    expect(swapFormReducer(start, { type: "deadline", minutes: 5 }).deadlineMinutes).toBe(5);
    expect(swapFormReducer(start, { type: "deadline", minutes: 0 }).deadlineMinutes).toBe(20);
    expect(swapFormReducer(start, { type: "deadline", minutes: 1.5 }).deadlineMinutes).toBe(20);
  });
});
