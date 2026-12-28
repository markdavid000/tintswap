import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findChartRange } from "@/config/chart";
import { fetchHistory, historyUrl, readBars } from "./pyth-history.server";

function range(key: string) {
  const found = findChartRange(key);
  if (!found) throw new Error(`No range ${key}.`);
  return found;
}

describe("readBars", () => {
  it("pairs each time with its closing price and drops bad closes", () => {
    expect(readBars({ s: "ok", t: [10, 20, 30], o: [1, 1, 1], c: [48000.5, 0, 48100] })).toEqual([
      [10, 48000.5],
      [30, 48100],
    ]);
  });

  it("returns no points when the range has none", () => {
    expect(readBars({ s: "no_data" })).toEqual([]);
  });

  it("refuses an answer it does not understand, instead of inventing points", () => {
    expect(() => readBars({ s: "error", errmsg: "bad symbol" })).toThrow();
    expect(() => readBars({ s: "ok", t: [1, 2], c: [3] })).toThrow();
    expect(() => readBars(null)).toThrow();
  });
});

describe("historyUrl", () => {
  it("asks for the range's bar size over its window, ending on a cache boundary", () => {
    const url = new URL(historyUrl("Crypto.BTC/USD", range("1D"), 1_000_050));
    expect(url.origin + url.pathname).toBe(
      "https://pyth.dourolabs.app/v1/fixed_rate@200ms/history"
    );
    expect(url.searchParams.get("symbol")).toBe("Crypto.BTC/USD");
    expect(url.searchParams.get("resolution")).toBe("5");
    expect(url.searchParams.get("to")).toBe("999960");
    expect(url.searchParams.get("from")).toBe(String(999_960 - 86_400));
  });

  it("gives every range its own bar size", () => {
    const sizes = ["1H", "1D", "1W", "1M", "1Y"].map((key) =>
      new URL(historyUrl("X", range(key), 0)).searchParams.get("resolution")
    );
    expect(sizes).toEqual(["1", "5", "60", "240", "1D"]);
  });
});

describe("fetchHistory", () => {
  beforeEach(() => vi.stubEnv("PYTH_API_KEY", "test-key"));
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends the key as a bearer token and caches for the range's lifetime", async () => {
    const fetchMock = vi.fn(async () => Response.json({ s: "ok", t: [1], c: [2] }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchHistory("Metal.XAU/USD", range("1W"), 0)).resolves.toEqual([[1, 2]]);
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("symbol=Metal.XAU%2FUSD"), {
      headers: { Authorization: "Bearer test-key" },
      cache: "force-cache",
      next: { revalidate: 600 },
    });
  });

  it("fails when the service answers with an error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("no", { status: 401 }))
    );
    await expect(fetchHistory("Crypto.BTC/USD", range("1H"), 0)).rejects.toThrow("401");
  });
});
