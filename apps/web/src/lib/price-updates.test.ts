import { afterEach, describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import { freshUpdates } from "./price-updates";

const usdt = findToken("USDT");
const btc = findToken("BTC");
if (!usdt || !btc || btc.price.kind !== "signed") throw new Error("Tokens are missing.");
const BTC_FEED = btc.price.feedId;

describe("freshUpdates", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("asks once per live feed and returns the updates", async () => {
    const fetcher = vi.fn(async () => ({ ok: true, json: async () => ({ updates: ["0xab"] }) }));
    vi.stubGlobal("fetch", fetcher);
    expect(await freshUpdates([btc, usdt, btc])).toEqual(["0xab"]);
    expect(fetcher).toHaveBeenCalledWith(`/api/prices?ids=${BTC_FEED}`, { cache: "no-store" });
  });

  it("needs no updates for fixed prices", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect(await freshUpdates([usdt])).toEqual([]);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("fails when the price service fails or answers badly", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, status: 503 }))
    );
    await expect(freshUpdates([btc])).rejects.toThrow("503");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => ({ updates: ["nope"] }) }))
    );
    await expect(freshUpdates([btc])).rejects.toThrow("unreadable");
  });
});
