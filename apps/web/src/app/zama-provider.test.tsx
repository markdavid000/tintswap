import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { use } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Config } from "wagmi";
import { ZamaContext } from "@/hooks/use-zama-loader";
import { AppZamaProvider } from "./zama-provider";
import { createZamaRuntime } from "./zama-runtime";

const { state } = vi.hoisted(() => ({
  state: {
    connection: { status: "disconnected" } as { status: string },
    created: null as null | Record<string, unknown>,
    sdks: 0,
  },
}));

vi.mock("wagmi", () => ({ useConnection: () => state.connection }));
vi.mock("@zama-fhe/react-sdk/wagmi", () => ({
  createConfig: (params: Record<string, unknown>) => {
    state.created = params;
    return params;
  },
}));
vi.mock("@zama-fhe/sdk", () => ({
  ZamaSDK: class {
    permits = { warmTransportKeyPair: async () => undefined };
    signer = undefined;
    constructor() {
      state.sdks += 1;
    }
    dispose() {}
  },
}));
vi.mock("@zama-fhe/sdk/internal", () => ({
  subscribeWalletAccountChanges: () => () => undefined,
}));
vi.mock("@zama-fhe/sdk/web", () => ({ web: () => ({ type: "web" }) }));

function Status() {
  const zama = use(ZamaContext);
  return <span>{zama?.status}</span>;
}

function renderProvider() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AppZamaProvider wagmiConfig={{} as Config}>
        <Status />
      </AppZamaProvider>
    </QueryClientProvider>
  );
}

describe("AppZamaProvider", () => {
  beforeEach(() => {
    state.connection = { status: "disconnected" };
    state.created = null;
    state.sdks = 0;
  });

  it("lets one reveal last a year, the longest Zama allows", () => {
    createZamaRuntime({} as Config);
    expect(state.created).toMatchObject({
      permitTTL: 365,
      transportKeyPairTTL: 365 * 24 * 60 * 60,
    });
  });

  it("leaves the hidden balance tools unloaded while no wallet is connected", async () => {
    renderProvider();
    expect(screen.getByText("idle")).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(state.sdks).toBe(0);
  });

  it("loads the hidden balance tools once a wallet connects", async () => {
    state.connection = { status: "connected" };
    renderProvider();
    await waitFor(() => expect(screen.getByText("ready")).toBeInTheDocument());
    expect(state.sdks).toBe(1);
  });
});
