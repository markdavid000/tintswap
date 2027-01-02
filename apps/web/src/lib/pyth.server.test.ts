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

describe("fetchSnapshot with a feed the plan does not cover", () => {
  it("keeps the other prices, and stops asking for the refused feed", async () => {
    const { fetchSnapshot } = await import("./pyth.server");
    const good = "a".repeat(64);
    const other = "b".repeat(64);
    const refused = "c".repeat(64);
    const hermesCalls: string[][] = [];
    const fetchMock = vi.fn((url: string) => {
      const ids = new URL(url).searchParams.getAll("ids[]").map((id) => id.replace(/^0x/, ""));
      hermesCalls.push(ids);
      if (ids.includes(refused)) return Promise.resolve(new Response("forbidden", { status: 403 }));
      return Promise.resolve(
        Response.json({
          parsed: ids.map((id) => entry(id, "100000000", "10000", -8, 1_800_000_000)),
        })
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("PYTH_API_KEY", crypto.randomUUID());

    const first = await fetchSnapshot([`0x${good}`, `0x${other}`, `0x${refused}`], false);
    expect(Object.keys(first.prices).sort()).toEqual([`0x${good}`, `0x${other}`]);

    hermesCalls.length = 0;
    const second = await fetchSnapshot([`0x${good}`, `0x${other}`, `0x${refused}`], false);
    expect(Object.keys(second.prices).sort()).toEqual([`0x${good}`, `0x${other}`]);
    expect(hermesCalls).toEqual([[good, other]]);
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
});

describe("fetchSnapshot with a key the service rejects", () => {
  it("fails loudly instead of dropping every price", async () => {
    const { fetchSnapshot } = await import("./pyth.server");
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("unauthorised", { status: 401 })))
    );
    vi.stubEnv("PYTH_API_KEY", crypto.randomUUID());
    await expect(
      fetchSnapshot([`0x${"d".repeat(64)}`, `0x${"e".repeat(64)}`], false)
    ).rejects.toThrow("401");
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
});

describe("fetchSnapshot when the service refuses bursts", () => {
  it("narrows down the refused feed one request at a time, never in parallel", async () => {
    const { fetchSnapshot } = await import("./pyth.server");
    const ids = Array.from({ length: 12 }, (_, index) => index.toString(16).padStart(64, "0"));
    const refused = ids[7];
    let inFlight = 0;
    let calls = 0;
    const fetchMock = vi.fn(async (url: string) => {
      inFlight += 1;
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 1));
      const asked = new URL(url).searchParams.getAll("ids[]").map((id) => id.replace(/^0x/, ""));
      const burst = inFlight > 1;
      inFlight -= 1;
      if (burst || asked.includes(refused)) return new Response("forbidden", { status: 403 });
      return Response.json({
        parsed: asked.map((id) => entry(id, "100000000", "10000", -8, 1_800_000_000)),
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("PYTH_API_KEY", crypto.randomUUID());

    const snapshot = await fetchSnapshot(
      ids.map((id) => `0x${id}`),
      false
    );
    expect(Object.keys(snapshot.prices)).toHaveLength(11);
    expect(snapshot.prices[`0x${refused}`]).toBeUndefined();
    expect(calls).toBeLessThanOrEqual(10);
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
});

describe("fetchSnapshot reuse", () => {
  it("reuses a price answer for a few seconds instead of asking again", async () => {
    const { fetchSnapshot } = await import("./pyth.server");
    const id = "f".repeat(64);
    const fetchMock = vi.fn(async (url: string) => {
      const asked = new URL(url).searchParams
        .getAll("ids[]")
        .map((value) => value.replace(/^0x/, ""));
      return Response.json({
        parsed: asked.map((value) => entry(value, "100000000", "10000", -8, 1_800_000_000)),
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("PYTH_API_KEY", crypto.randomUUID());
    await fetchSnapshot([`0x${id}`], false);
    await fetchSnapshot([`0x${id}`], false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
});
