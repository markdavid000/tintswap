import { afterEach, describe, expect, it, vi } from "vitest";
import { requestFeeDrip } from "./fee-drip";

const ACCOUNT = "0x00000000000000000000000000000000000000aa";

function reply(status: number, body: unknown) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));
}

describe("requestFeeDrip", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("posts the address and reports a sent top-up", async () => {
    reply(200, { hash: "0xabc" });
    expect(await requestFeeDrip(ACCOUNT)).toEqual({ kind: "sent" });
    expect(fetch).toHaveBeenCalledWith("/api/fee-drip", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address: ACCOUNT }),
    });
  });

  it("passes on the faucet's reason when it refuses", async () => {
    reply(409, { error: "refused", errorName: "FeeDripDailyCapReached" });
    expect(await requestFeeDrip(ACCOUNT)).toEqual({
      kind: "refused",
      errorName: "FeeDripDailyCapReached",
    });
  });

  it("says the server can't send for any other answer", async () => {
    reply(503, { error: "relayer-unavailable" });
    expect(await requestFeeDrip(ACCOUNT)).toEqual({ kind: "unavailable" });
    reply(409, { error: "refused" });
    expect(await requestFeeDrip(ACCOUNT)).toEqual({ kind: "unavailable" });
  });
});
