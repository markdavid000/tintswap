import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const KEY = crypto.randomUUID();
const ME = "0x300fc4641844fa7014d7eb154dc399c58b14ac77";
const OTHER = "0x8B4214954FDE18BCF0b8d00D306cF654AD6c57f2";
const USDT_CONTRACT = "0x55d398326f99059fF775485246999027B3197955";
const HASH_A = `0x${"a".repeat(64)}`;
const HASH_B = `0x${"b".repeat(64)}`;
const HASH_C = `0x${"c".repeat(64)}`;

const ask = (address: string) =>
  GET(new Request(`http://localhost/api/wallet-history?address=${address}`));

function nodereal(transfers: unknown[], pageKey?: string) {
  return Response.json({ jsonrpc: "2.0", id: 1, result: { transfers, pageKey } });
}

function direction(init: RequestInit | undefined): string {
  return JSON.parse(String(init?.body)).params[0].addressType;
}

let counter = 0;
function freshAddress() {
  counter += 1;
  return `0x${counter.toString(16).padStart(40, "0")}`;
}

describe("GET /api/wallet-history", () => {
  beforeEach(() => vi.stubEnv("NODEREAL_API_KEY", KEY));
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("refuses a bad address without calling the service", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect((await ask("nope")).status).toBe(400);
    expect((await ask("0x1234")).status).toBe(400);
    expect((await GET(new Request("http://localhost/api/wallet-history"))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says the history is unavailable when no key is set, without calling the service", async () => {
    vi.stubEnv("NODEREAL_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const response = await ask(ME);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "unavailable", reason: "no-key" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says the history is unavailable when the service fails, and never logs the key", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("down", { status: 500 }))
    );
    const response = await ask(freshAddress());
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ status: "unavailable", reason: "provider-failed" });
    expect(JSON.stringify(log.mock.calls)).not.toContain(KEY);
  });

  it("treats a service error answer and a strange answer as unavailable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ error: { code: -32000, message: `bad ${KEY}` } }))
    );
    const refused = await ask(freshAddress());
    expect(refused.status).toBe(502);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => nodereal([{ category: "external", hash: "nope" }]))
    );
    expect((await ask(freshAddress())).status).toBe(502);
  });

  it("maps coins, tokens and app use into plain records and asks for both directions", async () => {
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) =>
      direction(init) === "to"
        ? nodereal([])
        : nodereal([
            {
              category: "external",
              blockNum: "0x10",
              from: ME,
              to: OTHER,
              value: "0xde0b6b3a7640000",
              asset: "BNB",
              hash: HASH_A,
              blockTimeStamp: 1_800_000_000,
              gasPrice: 5_000_000_000,
              gasUsed: 21_000,
              receiptsStatus: 1,
            },
            {
              category: "20",
              from: OTHER,
              to: ME,
              value: "0x3e8",
              asset: "USDT",
              hash: HASH_B,
              blockTimestamp: 1_799_999_000,
              contractAddress: USDT_CONTRACT,
              decimal: "18",
            },
            {
              category: "external",
              from: ME,
              to: OTHER,
              value: "0x0",
              hash: HASH_C,
              blockTimeStamp: 1_799_998_000,
            },
            { category: "721", hash: HASH_C, from: ME, to: OTHER, blockTimeStamp: 1 },
          ])
    );
    vi.stubGlobal("fetch", fetchMock);
    const response = await ask(ME);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, max-age=60");
    const text = await response.text();
    expect(text).not.toContain(KEY);
    expect(JSON.parse(text)).toEqual({
      status: "ready",
      records: [
        {
          hash: HASH_A,
          time: 1_800_000_000,
          from: "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77",
          to: OTHER,
          value: "1000000000000000000",
          kind: "coin",
        },
        {
          hash: HASH_B,
          time: 1_799_999_000,
          from: OTHER,
          to: "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77",
          value: "1000",
          kind: "token",
          token: { address: USDT_CONTRACT, symbol: "USDT", decimals: 18 },
        },
        {
          hash: HASH_C,
          time: 1_799_998_000,
          from: "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77",
          to: OTHER,
          value: "0",
          kind: "call",
        },
      ],
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe(`https://bsc-testnet.nodereal.io/v1/${KEY}`);
    const body: unknown = JSON.parse(String(init?.body));
    expect(body).toMatchObject({
      method: "nr_getTransactionByAddress",
      params: [
        { address: "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77", category: ["external", "20"] },
      ],
    });
    expect(fetchMock.mock.calls.map(([, sent]) => direction(sent)).sort()).toEqual(["from", "to"]);
  });

  it("asks for sent and received, follows the next page, and merges newest first", async () => {
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      const sent = JSON.parse(String(init.body)).params[0];
      if (sent.addressType === "to") {
        return nodereal([
          {
            category: "external",
            from: OTHER,
            to: ME,
            value: "0x2",
            hash: HASH_B,
            blockTimeStamp: 5,
          },
        ]);
      }
      return sent.pageKey === "page-2"
        ? nodereal([
            {
              category: "external",
              from: ME,
              to: OTHER,
              value: "0x3",
              hash: HASH_C,
              blockTimeStamp: 1,
            },
          ])
        : nodereal(
            [
              {
                category: "external",
                from: ME,
                to: OTHER,
                value: "0x1",
                hash: HASH_A,
                blockTimeStamp: 9,
              },
            ],
            "page-2"
          );
    });
    vi.stubGlobal("fetch", fetchMock);
    const body = await (await ask(freshAddress())).json();
    expect(body.records.map((record: { hash: string }) => record.hash)).toEqual([
      HASH_A,
      HASH_B,
      HASH_C,
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("lists a transfer to yourself once", async () => {
    const self = freshAddress();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        nodereal([
          {
            category: "external",
            from: self,
            to: self,
            value: "0x1",
            hash: HASH_A,
            blockTimeStamp: 1,
          },
        ])
      )
    );
    expect((await (await ask(self)).json()).records).toHaveLength(1);
  });

  it("keeps each address for a minute before asking again", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(1_000_000);
    const fetchMock = vi.fn(async () => nodereal([]));
    vi.stubGlobal("fetch", fetchMock);
    const address = freshAddress();
    await ask(address);
    await ask(address.toUpperCase().replace("0X", "0x"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await ask(freshAddress());
    expect(fetchMock).toHaveBeenCalledTimes(4);
    vi.setSystemTime(1_000_000 + 61_000);
    await ask(address);
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });
});
