import {
  type TransactionSerialized,
  keccak256,
  parseTransaction,
  recoverTransactionAddress,
  verifyMessage,
  verifyTypedData,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { createConfig, createStorage, http } from "wagmi";
import {
  connect,
  disconnect,
  getConnection,
  reconnect,
  sendTransaction,
  signMessage,
  signTypedData,
  switchChain,
} from "wagmi/actions";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { appChain } from "@/config/chain";
import { GUEST_CONNECTOR_ID, guest } from "./guest-connector";
import { GUEST_STORAGE_KEY, forgetGuestKey } from "./guest-key";

const KEY = generatePrivateKey();
const RECIPIENT = "0x00000000000000000000000000000000000000aa";
const VERIFIER = "0x5ffdaAB0373E62E2ea2944776209aEf29E631A64";

const decryptPermit = {
  domain: { name: "Decryption", version: "1", chainId: 97n, verifyingContract: VERIFIER },
  types: {
    UserDecryptRequestVerification: [
      { name: "publicKey", type: "bytes" },
      { name: "contractAddresses", type: "address[]" },
      { name: "startTimestamp", type: "uint256" },
      { name: "durationDays", type: "uint256" },
      { name: "extraData", type: "bytes" },
    ],
  },
  primaryType: "UserDecryptRequestVerification",
  message: {
    publicKey: "0x1234",
    contractAddresses: [RECIPIENT],
    startTimestamp: 1_767_052_800n,
    durationDays: 365n,
    extraData: "0x00",
  },
} as const;

const node = vi.hoisted(() => ({ sent: [] as TransactionSerialized[] }));

function isSerialized(raw: unknown): raw is TransactionSerialized {
  return typeof raw === "string" && /^0x(0[1-4]|f)/.test(raw);
}

function answer(method: string, params: readonly unknown[]): unknown {
  switch (method) {
    case "eth_chainId":
      return "0x61";
    case "eth_getTransactionCount":
      return "0x3";
    case "eth_estimateGas":
      return "0x5208";
    case "eth_gasPrice":
      return "0x3b9aca00";
    case "eth_maxPriorityFeePerGas":
      return "0x0";
    case "eth_getBlockByNumber":
      return {
        number: "0x10",
        hash: `0x${"ab".repeat(32)}`,
        timestamp: "0x1",
        baseFeePerGas: "0x3b9aca00",
        gasLimit: "0x1c9c380",
        gasUsed: "0x0",
        transactions: [],
      };
    case "eth_sendRawTransaction": {
      const raw = params[0];
      if (!isSerialized(raw)) throw new Error("Bad raw.");
      node.sent.push(raw);
      return keccak256(raw);
    }
    default:
      throw new Error(`Unexpected ${method}`);
  }
}

function stubNode() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: unknown, init: { body: string }) => {
      const body: { id: number; method: string; params?: unknown[] } = JSON.parse(init.body);
      const result = answer(body.method, body.params ?? []);
      return new Response(JSON.stringify({ jsonrpc: "2.0", id: body.id, result }), {
        headers: { "Content-Type": "application/json" },
      });
    })
  );
}

function makeConfig() {
  return createConfig({
    chains: [appChain],
    connectors: [guest()],
    transports: { [appChain.id]: http() },
    storage: createStorage({ storage: window.localStorage }),
  });
}

function guestOf(config: ReturnType<typeof makeConfig>) {
  const connector = config.connectors.find((item) => item.id === GUEST_CONNECTOR_ID);
  if (!connector) throw new Error("Guest connector missing.");
  return connector;
}

async function providerOf(config: ReturnType<typeof makeConfig>) {
  const provider = await guestOf(config).getProvider();
  if (typeof provider !== "object" || provider === null || !("request" in provider)) {
    throw new Error("No provider.");
  }
  return provider as { request: (args: { method: string; params?: unknown }) => Promise<unknown> };
}

describe("guest connector", () => {
  beforeEach(() => {
    window.localStorage.clear();
    node.sent = [];
    stubNode();
  });

  afterEach(() => vi.unstubAllGlobals());

  it("creates a key in this browser on first connect and reuses it after", async () => {
    const config = makeConfig();
    const first = await connect(config, { connector: guestOf(config), chainId: appChain.id });
    const stored = window.localStorage.getItem(GUEST_STORAGE_KEY);
    expect(stored).toMatch(/^0x[0-9a-f]{64}$/);
    expect(first.chainId).toBe(97);
    await disconnect(config);
    const second = await connect(config, { connector: guestOf(config) });
    expect(second.accounts).toEqual(first.accounts);
    expect(window.localStorage.getItem(GUEST_STORAGE_KEY)).toBe(stored);
  });

  it("comes back after a reload but not after a disconnect", async () => {
    const config = makeConfig();
    await connect(config, { connector: guestOf(config) });
    const reloaded = makeConfig();
    await reconnect(reloaded);
    expect(getConnection(reloaded).status).toBe("connected");
    await disconnect(reloaded);
    const again = makeConfig();
    await reconnect(again);
    expect(getConnection(again).status).toBe("disconnected");
  });

  it("starts a new account once the old one is forgotten", async () => {
    const config = makeConfig();
    const first = await connect(config, { connector: guestOf(config) });
    await disconnect(config);
    forgetGuestKey();
    expect(window.localStorage.getItem(GUEST_STORAGE_KEY)).toBeNull();
    const second = await connect(config, { connector: guestOf(config) });
    expect(second.accounts[0]).not.toBe(first.accounts[0]);
  });

  it("signs reveal permissions and messages locally through wagmi", async () => {
    window.localStorage.setItem(GUEST_STORAGE_KEY, KEY);
    const config = makeConfig();
    await connect(config, { connector: guestOf(config) });
    const address = privateKeyToAccount(KEY).address;
    const permit = await signTypedData(config, decryptPermit);
    expect(await verifyTypedData({ address, signature: permit, ...decryptPermit })).toBe(true);
    const signed = await signMessage(config, { message: "hello" });
    expect(await verifyMessage({ address, message: "hello", signature: signed })).toBe(true);
    expect(node.sent).toEqual([]);
  });

  it("answers eth_signTypedData_v4 and personal_sign with JSON shaped requests", async () => {
    window.localStorage.setItem(GUEST_STORAGE_KEY, KEY);
    const config = makeConfig();
    await connect(config, { connector: guestOf(config) });
    const provider = await providerOf(config);
    const address = privateKeyToAccount(KEY).address;
    const json = JSON.stringify(
      {
        ...decryptPermit,
        types: {
          ...decryptPermit.types,
          EIP712Domain: [
            { name: "name", type: "string" },
            { name: "version", type: "string" },
            { name: "chainId", type: "uint256" },
            { name: "verifyingContract", type: "address" },
          ],
        },
      },
      (_key, value: unknown) => (typeof value === "bigint" ? value.toString() : value)
    );
    const signature = await provider.request({
      method: "eth_signTypedData_v4",
      params: [address, json],
    });
    expect(signature).toBe(await privateKeyToAccount(KEY).signTypedData(decryptPermit));
    const message = await provider.request({
      method: "personal_sign",
      params: ["0x6869", address],
    });
    expect(message).toBe(await privateKeyToAccount(KEY).signMessage({ message: "hi" }));
    await expect(
      provider.request({ method: "personal_sign", params: ["0x6869", RECIPIENT] })
    ).rejects.toThrow();
  });

  it("fills, signs and sends transactions itself on chain 97", async () => {
    window.localStorage.setItem(GUEST_STORAGE_KEY, KEY);
    const config = makeConfig();
    await connect(config, { connector: guestOf(config) });
    await sendTransaction(config, { to: RECIPIENT, value: 5n });
    const provider = await providerOf(config);
    await provider.request({
      method: "eth_sendTransaction",
      params: [{ from: privateKeyToAccount(KEY).address, to: RECIPIENT, value: "0x7" }],
    });
    expect(node.sent).toHaveLength(2);
    for (const raw of node.sent) {
      const parsed = parseTransaction(raw);
      expect(parsed.chainId).toBe(97);
      expect(parsed.nonce).toBe(3);
      expect(await recoverTransactionAddress({ serializedTransaction: raw })).toBe(
        privateKeyToAccount(KEY).address
      );
    }
    const [, second] = node.sent;
    if (!second) throw new Error("Second transaction missing.");
    expect(parseTransaction(second).value).toBe(7n);
  });

  it("refuses every chain but 97", async () => {
    const config = makeConfig();
    const connector = guestOf(config);
    await expect(connector.connect({ chainId: 56 })).rejects.toMatchObject({ code: 4902 });
    await connect(config, { connector });
    if (!connector.switchChain) throw new Error("No chain switch.");
    await expect(connector.switchChain({ chainId: 56 })).rejects.toMatchObject({ code: 4902 });
    expect((await switchChain(config, { chainId: 97 })).id).toBe(97);
    const provider = await providerOf(config);
    await expect(
      provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x38" }] })
    ).rejects.toMatchObject({ code: 4902 });
    await expect(
      provider.request({
        method: "eth_sendTransaction",
        params: [{ to: RECIPIENT, value: "0x1", chainId: "0x38" }],
      })
    ).rejects.toMatchObject({ code: 4902 });
    expect(await provider.request({ method: "eth_chainId" })).toBe("0x61");
    expect(node.sent).toEqual([]);
  });

  it("has no accounts and signs nothing without a key", async () => {
    const config = makeConfig();
    const provider = await providerOf(config);
    expect(await provider.request({ method: "eth_accounts" })).toEqual([]);
    await expect(
      provider.request({ method: "personal_sign", params: ["0x6869", RECIPIENT] })
    ).rejects.toThrow();
  });
});
