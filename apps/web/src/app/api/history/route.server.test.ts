import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const ask = (query: string) => GET(new Request(`http://localhost/api/history?${query}`));

describe("GET /api/history", () => {
  beforeEach(() => vi.stubEnv("PYTH_API_KEY", "secret-key"));
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("refuses tokens and ranges it does not know, without calling the service", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect((await ask("token=NOPE&range=1D")).status).toBe(400);
    expect((await ask("token=BTC&range=5Y")).status).toBe(400);
    expect((await ask("")).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns public market prices only, never the key", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ s: "ok", t: [100, 200], c: [48000, 48100], v: [0, 0] }))
    );
    const response = await ask("token=BTC&range=1D");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=120");
    const text = await response.text();
    expect(JSON.parse(text)).toEqual({
      points: [
        [100, 48000],
        [200, 48100],
      ],
    });
    expect(text).not.toContain("secret-key");
  });

  it("says the prices are unavailable when the service fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("down", { status: 503 }))
    );
    const response = await ask("token=XAU&range=1Y");
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "history-unavailable" });
  });
});
