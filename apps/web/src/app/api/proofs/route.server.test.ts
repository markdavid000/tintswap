import { beforeEach, describe, expect, it, vi } from "vitest";

const service = vi.hoisted(() => ({ check: vi.fn(), waiting: vi.fn() }));
vi.mock("@/lib/proofs.server", () => ({
  checkProofs: service.check,
  waitingProofIds: service.waiting,
}));

const { GET, POST } = await import("./route");

let ip = 0;

function post(body: string, from = `10.0.0.${++ip}`) {
  return POST(
    new Request("http://localhost/api/proofs", {
      method: "POST",
      body,
      headers: { "x-forwarded-for": from },
    })
  );
}

function get(from = `10.0.1.${++ip}`) {
  return GET(new Request("http://localhost/api/proofs", { headers: { "x-forwarded-for": from } }));
}

describe("POST /api/proofs", () => {
  beforeEach(() => {
    service.check.mockReset();
    service.waiting.mockReset();
  });

  it("rejects missing, malformed or out of range ids without checking anything", async () => {
    for (const body of [
      "",
      "not json",
      "{}",
      "null",
      JSON.stringify({ proofId: 4 }),
      JSON.stringify({ proofId: "0" }),
      JSON.stringify({ proofId: "-1" }),
      JSON.stringify({ proofId: "1e3" }),
      JSON.stringify({ proofId: "0x10" }),
      JSON.stringify({ proofIds: [] }),
      JSON.stringify({ proofIds: ["1", "two"] }),
      JSON.stringify({ proofIds: Array.from({ length: 51 }, (_, i) => String(i + 1)) }),
    ]) {
      const response = await post(body);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "bad-proof-id" });
    }
    expect(service.check).not.toHaveBeenCalled();
  });

  it("checks one proof and returns the verified answer", async () => {
    service.check.mockResolvedValue([
      { proofId: 7n, status: "checked", result: true, hash: "0xabc" },
    ]);
    const response = await post(JSON.stringify({ proofId: "7" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      results: [{ proofId: "7", status: "checked", result: true, hash: "0xabc" }],
    });
    expect(service.check).toHaveBeenCalledWith([7n]);
  });

  it("accepts the keeper's list, dropping repeats, and reports proofs already checked or unknown", async () => {
    service.check.mockResolvedValue([
      { proofId: 1n, status: "already-checked" },
      { proofId: 2n, status: "unknown" },
      { proofId: 3n, status: "waiting" },
    ]);
    const response = await post(JSON.stringify({ proofIds: ["1", "2", "2", "3"] }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      results: [
        { proofId: "1", status: "already-checked" },
        { proofId: "2", status: "unknown" },
        { proofId: "3", status: "waiting" },
      ],
    });
    expect(service.check).toHaveBeenCalledWith([1n, 2n, 3n]);
  });

  it("says when the checker is not set up", async () => {
    service.check.mockResolvedValue(null);
    const response = await post(JSON.stringify({ proofId: "1" }));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "unavailable" });
  });

  it("hides the failure's details and logs it", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    service.check.mockRejectedValue(new Error("node down, key 0xsecret"));
    const response = await post(JSON.stringify({ proofId: "1" }));
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain("secret");
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
  });

  it("refuses a caller who asks too often", async () => {
    service.check.mockResolvedValue([{ proofId: 1n, status: "already-checked" }]);
    const statuses: number[] = [];
    for (let i = 0; i < 21; i += 1) {
      statuses.push((await post(JSON.stringify({ proofId: "1" }), "10.9.9.9")).status);
    }
    expect(statuses.slice(0, 20).every((status) => status === 200)).toBe(true);
    expect(statuses[20]).toBe(429);
    expect((await post(JSON.stringify({ proofId: "1" }), "10.9.9.10")).status).toBe(200);
  });
});

describe("GET /api/proofs", () => {
  beforeEach(() => {
    service.check.mockReset();
    service.waiting.mockReset();
  });

  it("checks every waiting proof", async () => {
    service.waiting.mockResolvedValue([4n, 5n]);
    service.check.mockResolvedValue([
      { proofId: 4n, status: "checked", result: false, hash: "0x1" },
      { proofId: 5n, status: "busy" },
    ]);
    const response = await get();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      results: [
        { proofId: "4", status: "checked", result: false, hash: "0x1" },
        { proofId: "5", status: "busy" },
      ],
    });
    expect(service.check).toHaveBeenCalledWith([4n, 5n]);
  });

  it("says when the checker is not set up", async () => {
    service.waiting.mockResolvedValue(null);
    expect((await get()).status).toBe(503);
    expect(service.check).not.toHaveBeenCalled();
  });

  it("refuses a caller who asks too often", async () => {
    service.waiting.mockResolvedValue([]);
    service.check.mockResolvedValue([]);
    for (let i = 0; i < 20; i += 1) expect((await get("10.8.8.8")).status).toBe(200);
    expect((await get("10.8.8.8")).status).toBe(429);
  });
});
