import {
  type Hex,
  createWalletClient,
  custom,
  getAddress,
  hexToBigInt,
  hexToNumber,
  http,
  isAddress,
  isHex,
  numberToHex,
  ProviderDisconnectedError,
  SwitchChainError,
  UnauthorizedProviderError,
} from "viem";
import { type PrivateKeyAccount, privateKeyToAccount } from "viem/accounts";
import { createConnector } from "wagmi";
import { appChain } from "@/config/chain";
import { loadOrCreateGuestKey, readGuestKey } from "./guest-key";
import { parseTypedData } from "./typed-data";

export const GUEST_CONNECTOR_ID = "tintswap-guest";

const CHAIN_HEX = numberToHex(appChain.id);

interface GuestRequest {
  method: string;
  params?: unknown;
}

interface GuestProvider {
  request: (request: GuestRequest) => Promise<unknown>;
}

function refuseChain() {
  return new SwitchChainError(new Error(`The test account only works on chain ${appChain.id}.`));
}

function paramList(params: unknown): readonly unknown[] {
  return Array.isArray(params) ? params : [];
}

function hexField(fields: Map<string, unknown>, name: string): Hex | undefined {
  const value = fields.get(name);
  return typeof value === "string" && isHex(value) ? value : undefined;
}

function assertOwnAddress(account: PrivateKeyAccount, address: unknown) {
  if (typeof address !== "string" || !isAddress(address)) return;
  if (getAddress(address) !== account.address) {
    throw new UnauthorizedProviderError(new Error("That address is not this test account."));
  }
}

function chainIdOf(params: unknown): number | null {
  const [first] = paramList(params);
  if (typeof first !== "object" || first === null) return null;
  const chainId = hexField(new Map(Object.entries(first)), "chainId");
  return chainId ? hexToNumber(chainId) : null;
}

async function sendTransaction(account: PrivateKeyAccount, param: unknown): Promise<Hex> {
  if (typeof param !== "object" || param === null) throw new Error("No transaction to send.");
  const fields = new Map<string, unknown>(Object.entries(param));
  const chainId = hexField(fields, "chainId");
  if (chainId && hexToNumber(chainId) !== appChain.id) throw refuseChain();
  assertOwnAddress(account, fields.get("from"));
  const to = fields.get("to");
  const value = hexField(fields, "value");
  const gas = hexField(fields, "gas");
  const nonce = hexField(fields, "nonce");
  const gasPrice = hexField(fields, "gasPrice");
  const maxFeePerGas = hexField(fields, "maxFeePerGas");
  const maxPriorityFeePerGas = hexField(fields, "maxPriorityFeePerGas");
  const client = createWalletClient({ account, chain: appChain, transport: http() });
  const request = {
    to: typeof to === "string" && isAddress(to) ? getAddress(to) : undefined,
    data: hexField(fields, "data") ?? hexField(fields, "input"),
    value: value ? hexToBigInt(value) : undefined,
    gas: gas ? hexToBigInt(gas) : undefined,
    nonce: nonce ? hexToNumber(nonce) : undefined,
  };
  if (gasPrice) return client.sendTransaction({ ...request, gasPrice: hexToBigInt(gasPrice) });
  return client.sendTransaction({
    ...request,
    maxFeePerGas: maxFeePerGas ? hexToBigInt(maxFeePerGas) : undefined,
    maxPriorityFeePerGas: maxPriorityFeePerGas ? hexToBigInt(maxPriorityFeePerGas) : undefined,
  });
}

function currentAccount() {
  const key = readGuestKey();
  if (!key) throw new ProviderDisconnectedError(new Error("There is no test account."));
  return privateKeyToAccount(key);
}

function createGuestProvider(): GuestProvider {
  const node = http()({ chain: appChain, retryCount: 0 });
  return {
    async request({ method, params }) {
      const list = paramList(params);
      switch (method) {
        case "eth_chainId":
          return CHAIN_HEX;
        case "net_version":
          return String(appChain.id);
        case "eth_accounts": {
          const key = readGuestKey();
          return key ? [privateKeyToAccount(key).address] : [];
        }
        case "eth_requestAccounts":
          return [currentAccount().address];
        case "wallet_switchEthereumChain":
        case "wallet_addEthereumChain":
          if (chainIdOf(params) !== appChain.id) throw refuseChain();
          return null;
        case "personal_sign": {
          const account = currentAccount();
          const [message, address] = list;
          assertOwnAddress(account, address);
          if (typeof message !== "string" || !isHex(message)) throw new Error("Nothing to sign.");
          return account.signMessage({ message: { raw: message } });
        }
        case "eth_signTypedData_v4": {
          const account = currentAccount();
          const [address, typedData] = list;
          assertOwnAddress(account, address);
          if (typeof typedData !== "string") throw new Error("Nothing to sign.");
          return account.signTypedData(parseTypedData(typedData));
        }
        case "eth_sendTransaction":
          return sendTransaction(currentAccount(), list[0]);
        default:
          return node.request({ method, params });
      }
    },
  };
}

export function guest() {
  return createConnector<GuestProvider>((config) => {
    const provider = createGuestProvider();
    const disconnectedFlag = `${GUEST_CONNECTOR_ID}.disconnected`;
    return {
      id: GUEST_CONNECTOR_ID,
      name: "Test account",
      type: "guest",
      async connect({ chainId, withCapabilities } = {}) {
        if (chainId !== undefined && chainId !== appChain.id) throw refuseChain();
        const { address } = privateKeyToAccount(loadOrCreateGuestKey());
        await config.storage?.removeItem(disconnectedFlag);
        return {
          accounts: (withCapabilities ? [{ address, capabilities: {} }] : [address]) as never,
          chainId: appChain.id,
        };
      },
      async disconnect() {
        await config.storage?.setItem(disconnectedFlag, true);
      },
      async getAccounts() {
        return [currentAccount().address];
      },
      async getChainId() {
        return appChain.id;
      },
      async getProvider() {
        return provider;
      },
      async getClient() {
        return createWalletClient({
          account: currentAccount(),
          chain: appChain,
          transport: custom(provider),
        });
      },
      async isAuthorized() {
        if (await config.storage?.getItem(disconnectedFlag)) return false;
        return readGuestKey() !== null;
      },
      async switchChain({ chainId }) {
        if (chainId !== appChain.id) throw refuseChain();
        return appChain;
      },
      onAccountsChanged(accounts) {
        if (accounts.length === 0) this.onDisconnect();
        else config.emitter.emit("change", { accounts: accounts.map((item) => getAddress(item)) });
      },
      onChainChanged(chain) {
        config.emitter.emit("change", { chainId: Number(chain) });
      },
      onDisconnect() {
        config.emitter.emit("disconnect");
      },
    };
  });
}
