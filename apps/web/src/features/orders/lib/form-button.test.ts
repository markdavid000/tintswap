import { describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import { chooseFormButton } from "./form-button";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc) throw new Error("Tokens are missing.");

const READY = {
  sell: usdt,
  buy: btc,
  amount: 5_000_000n,
  problem: null,
  wallet: "connected" as const,
  balance: { status: "revealed" as const, amount: 10_000_000n },
  full: false,
};

describe("chooseFormButton", () => {
  it("goes when everything is in place", () => {
    expect(chooseFormButton(READY)).toEqual({ kind: "go" });
  });

  it("asks for what is missing, in order", () => {
    expect(chooseFormButton({ ...READY, buy: null }).kind).toBe("select-token");
    expect(chooseFormButton({ ...READY, buy: usdt }).kind).toBe("same-token");
    expect(chooseFormButton({ ...READY, amount: null }).kind).toBe("enter-amount");
    expect(chooseFormButton({ ...READY, problem: { kind: "enter-price" } }).kind).toBe(
      "enter-price"
    );
    expect(chooseFormButton({ ...READY, wallet: "disconnected" }).kind).toBe("connect");
    expect(chooseFormButton({ ...READY, wallet: "wrong-network" }).kind).toBe("switch");
  });

  it("waits for the wallet to come back after a reload instead of asking to connect", () => {
    expect(chooseFormButton({ ...READY, wallet: "loading" }).kind).toBe("checking-wallet");
  });

  it("follows the hidden balance", () => {
    expect(
      chooseFormButton({
        ...READY,
        balance: { status: "sealed", reveal: vi.fn(), revealing: true },
      })
    ).toEqual({ kind: "reveal", revealing: true });
    expect(chooseFormButton({ ...READY, balance: { status: "loading" } }).kind).toBe(
      "checking-balance"
    );
    expect(chooseFormButton({ ...READY, balance: { status: "failed", retry: vi.fn() } }).kind).toBe(
      "balance-failed"
    );
    expect(chooseFormButton({ ...READY, amount: 20_000_000n })).toEqual({
      kind: "not-enough",
      token: usdt,
    });
    expect(chooseFormButton({ ...READY, balance: { status: "revealed", amount: 0n } })).toEqual({
      kind: "get-tokens",
      token: usdt,
    });
  });

  it("stops at three running", () => {
    expect(chooseFormButton({ ...READY, full: true }).kind).toBe("full");
  });
});
