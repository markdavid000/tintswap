import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAddress } from "viem";
import { POST } from "./route";

const relay = vi.hoisted(() => vi.fn());
vi.mock("@/lib/relayer.server", () => ({ relayFeeDrip: relay }));

const ACCOUNT = getAddress("0x8ba1f109551bd432803012645ac136ddd64dba72");

function post(body: string) {
  return POST(new Request("http://localhost/api/fee-drip", { method: "POST", body }));
}

describe("POST /api/fee-drip", () => {
  beforeEach(() => relay.mockReset());

  it("rejects a missing or malformed address without touching the relayer", async () => {
    for (const body of [
      "",
      "{}",
      "{oops",
      "null",
      JSON.stringify({ address: "0x12" }),
      "not json",
    ]) {
      const response = await post(body);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "bad-address" });
    }
    expect(relay).not.toHaveBeenCalled();
  });

  it("sends the top-up to the checksummed address", async () => {
    relay.mockResolvedValue({ kind: "sent", hash: "0xabc" });
    const response = await post(JSON.stringify({ address: ACCOUNT.toLowerCase() }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ hash: "0xabc" });
    expect(relay).toHaveBeenCalledWith(ACCOUNT);
  });

  it("passes on the faucet's refusal", async () => {
    relay.mockResolvedValue({ kind: "refused", errorName: "FeeDripAlreadyUsed" });
    const response = await post(JSON.stringify({ address: ACCOUNT }));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "refused", errorName: "FeeDripAlreadyUsed" });
  });

  it("says when the relayer is not set up, and when sending fails", async () => {
    relay.mockResolvedValue({ kind: "unavailable" });
    expect((await post(JSON.stringify({ address: ACCOUNT }))).status).toBe(503);
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    relay.mockImplementation(() => {
      throw new Error("node down, key 0xsecret");
    });
    const response = await post(JSON.stringify({ address: ACCOUNT }));
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain("secret");
    expect(logged).toHaveBeenCalled();
    expect(relay).toHaveBeenCalledWith(ACCOUNT);
    relay.mockReset();
    logged.mockRestore();
  });
});
