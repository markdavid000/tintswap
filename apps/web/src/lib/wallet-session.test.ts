import { createConfig, http } from "wagmi";
import { connect, reconnect } from "wagmi/actions";
import { mock } from "wagmi/connectors";
import { describe, expect, it, vi } from "vitest";
import { appChain } from "@/config/chain";
import {
  isWalletSessionSettled,
  subscribeWalletSession,
  trackWalletSession,
} from "./wallet-session";

const ACCOUNT = "0x00000000000000000000000000000000000000a1";

function makeConfig(reconnectable = false) {
  return createConfig({
    chains: [appChain],
    connectors: [
      mock({
        accounts: [ACCOUNT],
        features: { reconnect: reconnectable, defaultConnected: reconnectable },
      }),
    ],
    transports: { [appChain.id]: http() },
    storage: null,
    ssr: true,
  });
}

describe("wallet session", () => {
  it("is not settled before the first reconnect, even though wagmi says disconnected", () => {
    const config = makeConfig();
    trackWalletSession(config);
    expect(config.state.status).toBe("disconnected");
    expect(isWalletSessionSettled(config)).toBe(false);
  });

  it("settles once the first reconnect finds no wallet and tells listeners", async () => {
    const config = makeConfig();
    trackWalletSession(config);
    const listener = vi.fn();
    subscribeWalletSession(config, listener);
    await reconnect(config);
    expect(config.state.status).toBe("disconnected");
    expect(isWalletSessionSettled(config)).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("settles once the first reconnect brings a wallet back", async () => {
    const config = makeConfig(true);
    trackWalletSession(config);
    await reconnect(config);
    expect(config.state.status).toBe("connected");
    expect(isWalletSessionSettled(config)).toBe(true);
  });

  it("stays settled when the person connects later", async () => {
    const config = makeConfig();
    trackWalletSession(config);
    await reconnect(config);
    const connecting = connect(config, { connector: config.connectors[0] });
    expect(isWalletSessionSettled(config)).toBe(true);
    await connecting;
    expect(isWalletSessionSettled(config)).toBe(true);
  });

  it("stops telling a listener once it unsubscribes", async () => {
    const config = makeConfig();
    trackWalletSession(config);
    const listener = vi.fn();
    const unsubscribe = subscribeWalletSession(config, listener);
    unsubscribe();
    await reconnect(config);
    expect(listener).not.toHaveBeenCalled();
  });

  it("treats a config nobody tracks as settled", () => {
    expect(isWalletSessionSettled(makeConfig())).toBe(true);
  });
});
