import { describe, expect, it } from "vitest";
import { claimState, feeTopUp, waitParts } from "./faucet";

const DRIP = {
  amount: 5_000_000_000_000_000n,
  dailyCap: 250_000_000_000_000_000n,
  maxRecipientBalance: 2_000_000_000_000_000n,
  drippedToday: 0n,
};

describe("claimState", () => {
  it("is ready when the next claim time has passed or was never set", () => {
    expect(claimState(0n, 1_000n)).toEqual({ kind: "ready" });
    expect(claimState(1_000n, 1_000n)).toEqual({ kind: "ready" });
  });

  it("waits until the next claim time", () => {
    expect(claimState(1_001n, 1_000n)).toEqual({ kind: "waiting", seconds: 1n });
  });
});

describe("waitParts", () => {
  it("splits a wait into hours and minutes, rounding minutes up", () => {
    expect(waitParts(5n * 3_600n + 12n * 60n)).toEqual({ hours: 5, minutes: 12 });
    expect(waitParts(61n)).toEqual({ hours: 0, minutes: 2 });
    expect(waitParts(1n)).toEqual({ hours: 0, minutes: 1 });
    expect(waitParts(3_600n)).toEqual({ hours: 1, minutes: 0 });
  });
});

describe("feeTopUp", () => {
  const base = {
    used: false,
    wallet: 1_000_000_000_000n,
    faucet: 100_000_000_000_000_000n,
    ...DRIP,
  };

  it("offers the top-up to a wallet with almost no test BNB", () => {
    expect(feeTopUp(base)).toBe("offer");
  });

  it("stays out of the way once used, or when the wallet already has enough", () => {
    expect(feeTopUp({ ...base, used: true })).toBe("hidden");
    expect(feeTopUp({ ...base, wallet: DRIP.maxRecipientBalance + 1n })).toBe("hidden");
  });

  it("sends people to the official faucet when ours cannot pay", () => {
    expect(feeTopUp({ ...base, faucet: DRIP.amount - 1n })).toBe("unavailable");
    expect(feeTopUp({ ...base, drippedToday: DRIP.dailyCap - DRIP.amount + 1n })).toBe(
      "unavailable"
    );
    expect(feeTopUp({ ...base, amount: 0n })).toBe("unavailable");
  });

  it("offers an empty wallet the free top-up, since our server pays its fee", () => {
    expect(feeTopUp({ ...base, wallet: 0n })).toBe("offer");
  });

  it("sends an empty wallet that already had its top-up to the official faucet", () => {
    expect(feeTopUp({ ...base, wallet: 0n, used: true })).toBe("needs-bnb");
  });
});
