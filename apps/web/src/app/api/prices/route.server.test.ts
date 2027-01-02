import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signedFeeds } from "@/config/tokens";
import { multicallAnswer, rpcServer } from "@/lib/chainlink-rpc.testing";
import { GET } from "./route";

vi.mock("@tintswap/contracts", async (importOriginal) => {
  const { withBnbChainDeployment } = await import("@/config/bnb-chain-deployment.testing");
  return withBnbChainDeployment(await importOriginal());
});

const KEY = "0x4444444444444444444444444444444444444444444444444444444444444444";
const MONDAY = Date.parse("2027-01-04T15:00:00Z");

let clock = MONDAY;
let visitor = 0;

function ask(query = "", from = `10.0.0.${visitor}`) {
  return GET(
    new Request(`http://app/api/prices${query}`, { headers: { "x-forwarded-for": from } })
  );
}

function serve() {
  const now = Math.floor(clock / 1000);
  const server = rpcServer(() =>
    multicallAnswer(
      signedFeeds.map((feed) => ({
        answer: BigInt(feed.feedId) * 100_000_000n,
        updatedAt: BigInt(now - 5),
      }))
    )
  );
  vi.stubGlobal("fetch", server.fetcher);
  return server;
}

describe("GET /api/prices", () => {
  beforeEach(() => {
    clock += 60_000;
    visitor += 1;
    vi.spyOn(Date, "now").mockImplementation(() => clock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns every display price from one read, keyed by feed, with no updates", async () => {
    const server = serve();
    const response = await ask();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const body = await response.json();
    expect(body.updates).toEqual([]);
    expect(body.prices["1"]).toEqual({
      price: "100000000",
      confidence: "100000",
      publishTime: Math.floor(clock / 1000),
      sourceTime: Math.floor(clock / 1000) - 5,
      marketOpen: true,
    });
    expect(server.calls).toHaveLength(1);
  });

  it("signs one update for the asked feeds, naming a shared feed once and ignoring unknown ones", async () => {
    vi.stubEnv("PRICE_SIGNER_PRIVATE_KEY", KEY);
    serve();
    const body = await (await ask("?ids=1,1,999,abc,2")).json();
    expect(Object.keys(body.prices).sort()).toEqual(["1", "2"]);
    expect(body.updates).toHaveLength(1);
    expect(body.updates[0]).toMatch(/^0x54494e54[0-9a-f]+$/);
  });

  it("answers an empty list for feeds it does not know, without reading", async () => {
    const server = serve();
    expect(await (await ask("?ids=999")).json()).toEqual({ prices: {}, updates: [] });
    expect(server.calls).toHaveLength(0);
  });

  it("fails an update request when the signer key is missing, keeps display working, and never logs a key", async () => {
    serve();
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const refused = await ask("?ids=1");
    expect(refused.status).toBe(502);
    expect(await refused.json()).toEqual({ error: "prices-unavailable" });
    expect((await ask()).status).toBe(200);
    vi.stubEnv("PRICE_SIGNER_PRIVATE_KEY", KEY);
    await ask("?ids=1");
    expect(JSON.stringify(logged.mock.calls)).not.toContain(KEY.slice(2));
    expect(String(logged.mock.calls[0]?.[0])).toContain("PRICE_SIGNER_PRIVATE_KEY is not set");
  });

  it("answers 502 when no free node answers", async () => {
    vi.stubGlobal("fetch", rpcServer(() => 503).fetcher);
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = await ask();
    expect(response.status).toBe(502);
    expect(logged).toHaveBeenCalled();
  });

  it("slows down one visitor who asks too often", async () => {
    serve();
    for (let i = 0; i < 120; i += 1) await ask("?ids=999", "10.9.9.9");
    const response = await ask("?ids=999", "10.9.9.9");
    expect(response.status).toBe(429);
    expect((await ask("?ids=999", "10.9.9.8")).status).toBe(200);
  });
});
