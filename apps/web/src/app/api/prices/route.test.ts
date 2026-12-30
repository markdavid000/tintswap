import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const BTC = "0xe62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43";

function hermes() {
  return Response.json({
    parsed: [
      { id: BTC.slice(2), price: { price: "4900000000000", conf: "1", expo: -8, publish_time: 9 } },
    ],
  });
}

describe("GET /api/prices", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends a Pyth Pro update for the tokens a swap asks for", async () => {
    vi.stubEnv("PYTH_API_KEY", "key");
    const fetchMock = vi.fn((url: string, init?: RequestInit) =>
      Promise.resolve(
        url.includes("pyth-lazer") && init?.method === "POST"
          ? Response.json({ evm: { data: "2a22" } })
          : hermes()
      )
    );
    vi.stubGlobal("fetch", fetchMock);
    const response = await GET(new Request(`http://app/api/prices?ids=${BTC}`));
    expect(await response.json()).toEqual({
      prices: { [BTC]: { price: "4900000000000", publishTime: 9 } },
      updates: ["0x2a22"],
    });
    const pro = fetchMock.mock.calls.find(([url]) => url.includes("pyth-lazer"));
    expect(JSON.parse(String(pro?.[1]?.body))).toMatchObject({
      priceFeedIds: [1],
      formats: ["evm"],
    });
  });

  it("only reads prices when nothing asks for an update", async () => {
    vi.stubEnv("PYTH_API_KEY", "key");
    const fetchMock = vi.fn(() => Promise.resolve(hermes()));
    vi.stubGlobal("fetch", fetchMock);
    const body = await (await GET(new Request("http://app/api/prices"))).json();
    expect(body.updates).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("answers 502 when the update service fails", async () => {
    vi.stubEnv("PYTH_API_KEY", "key");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        Promise.resolve(url.includes("pyth-lazer") ? new Response("no", { status: 401 }) : hermes())
      )
    );
    const response = await GET(new Request(`http://app/api/prices?ids=${BTC}`));
    expect(response.status).toBe(502);
  });
});
