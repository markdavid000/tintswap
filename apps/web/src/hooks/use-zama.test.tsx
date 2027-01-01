import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { appTokens } from "@/config/tokens";
import { useRevealPermit } from "./use-reveal-permit";
import { useEncrypt, useGrantPermit, useHasPermit, useLoadZamaSdk } from "./use-zama";
import { ZamaContext, type ZamaLoader, type ZamaRuntime } from "./use-zama-loader";

const ACCOUNT = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";
const CONTRACTS = appTokens.map((token) => token.confidentialAddress);

vi.mock("wagmi", () => ({
  useConnection: () => ({ status: "connected", address: ACCOUNT, chainId: 97 }),
}));
vi.mock("@/lib/notify", () => ({
  notify: { loading: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn(), dismiss: vi.fn() },
}));

function fakeRuntime() {
  const hasPermit = vi.fn(async () => true);
  const grant = vi.fn(async (_contracts: string[]) => undefined);
  const encrypt = vi.fn(async () => ({ encryptedValues: ["0xaa"], inputProof: "0xbb" }));
  const sdk = { signer: undefined };
  const runtime = {
    sdk,
    watchAccount: () => () => undefined,
    query: {
      hashFn: (key: readonly unknown[]) => JSON.stringify(key),
      zamaQueryKeys: { hasPermit: { all: ["zama.hasPermit"] } },
      hasPermitQueryOptions: (_sdk: unknown, config: { contractAddresses: string[] }) => ({
        queryKey: ["zama.hasPermit", config],
        queryFn: hasPermit,
        enabled: true,
      }),
      grantPermitMutationOptions: () => ({ mutationKey: ["zama.grantPermit"], mutationFn: grant }),
      encryptMutationOptions: () => ({ mutationKey: ["zama.encrypt"], mutationFn: encrypt }),
    },
  } as unknown as ZamaRuntime;
  return { runtime, hasPermit, grant, encrypt };
}

function loader(overrides: Partial<ZamaLoader>): ZamaLoader {
  return {
    status: "idle",
    runtime: null,
    error: null,
    load: vi.fn(async () => {
      throw new Error("not loaded");
    }),
    ...overrides,
  };
}

function wrapperFor(zama: ZamaLoader, client = new QueryClient()) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>
        <ZamaContext value={zama}>{children}</ZamaContext>
      </QueryClientProvider>
    );
  };
}

describe("lazy Zama hooks", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  it("waits without data or an error while the tools load, and fetches nothing", async () => {
    const fake = fakeRuntime();
    const { result } = renderHook(() => useHasPermit({ contractAddresses: CONTRACTS }), {
      wrapper: wrapperFor(loader({ status: "loading" })),
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(result.current.data).toBeUndefined();
    expect(result.current.isError).toBe(false);
    expect(result.current.isPending).toBe(true);
    expect(fake.hasPermit).not.toHaveBeenCalled();
  });

  it("reads through the loaded tools once they are ready", async () => {
    const fake = fakeRuntime();
    const { result } = renderHook(() => useHasPermit({ contractAddresses: CONTRACTS }), {
      wrapper: wrapperFor(loader({ status: "ready", runtime: fake.runtime })),
    });
    await waitFor(() => expect(result.current.data).toBe(true));
    expect(fake.hasPermit).toHaveBeenCalledTimes(1);
  });

  it("respects a caller that turns the read off", async () => {
    const fake = fakeRuntime();
    const { result } = renderHook(
      () => useHasPermit({ contractAddresses: CONTRACTS }, { enabled: false }),
      { wrapper: wrapperFor(loader({ status: "ready", runtime: fake.runtime })) }
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(result.current.data).toBeUndefined();
    expect(fake.hasPermit).not.toHaveBeenCalled();
  });

  it("reports a failed download as an error, and a retry downloads again", async () => {
    const error = new Error("offline");
    const load = vi.fn(async (): Promise<ZamaRuntime> => {
      throw error;
    });
    const { result } = renderHook(() => useHasPermit({ contractAddresses: CONTRACTS }), {
      wrapper: wrapperFor(loader({ status: "failed", error, load })),
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBe(error);
    expect(load).toHaveBeenCalledTimes(1);
    await act(async () => {
      await result.current.refetch();
    });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("downloads the tools on demand when an action needs them", async () => {
    const fake = fakeRuntime();
    const load = vi.fn(async () => fake.runtime);
    const { result } = renderHook(() => useEncrypt(), {
      wrapper: wrapperFor(loader({ status: "idle", load })),
    });
    let sealed: unknown;
    await act(async () => {
      sealed = await result.current.mutateAsync({
        values: [{ type: "euint64", value: 1n }],
        contractAddress: ACCOUNT,
        userAddress: ACCOUNT,
      });
    });
    expect(load).toHaveBeenCalledTimes(1);
    expect(fake.encrypt).toHaveBeenCalledTimes(1);
    expect(sealed).toEqual({ encryptedValues: ["0xaa"], inputProof: "0xbb" });
  });

  it("fails an action cleanly when the tools cannot download", async () => {
    const load = vi.fn(async (): Promise<ZamaRuntime> => {
      throw new Error("offline");
    });
    const { result } = renderHook(() => useEncrypt(), {
      wrapper: wrapperFor(loader({ status: "failed", load })),
    });
    await act(async () => {
      await expect(
        result.current.mutateAsync({
          values: [{ type: "euint64", value: 1n }],
          contractAddress: ACCOUNT,
          userAddress: ACCOUNT,
        })
      ).rejects.toThrow("offline");
    });
  });

  it("forgets the old reveal check after a new reveal is granted", async () => {
    const fake = fakeRuntime();
    const client = new QueryClient();
    client.setQueryData(["zama.hasPermit", { contractAddresses: CONTRACTS }], false);
    const { result } = renderHook(() => useGrantPermit(), {
      wrapper: wrapperFor(
        loader({ status: "ready", runtime: fake.runtime, load: async () => fake.runtime }),
        client
      ),
    });
    await act(async () => {
      await result.current.mutateAsync(CONTRACTS);
    });
    expect(fake.grant).toHaveBeenCalledWith(CONTRACTS);
    expect(client.getQueryData(["zama.hasPermit", { contractAddresses: CONTRACTS }])).toBe(
      undefined
    );
  });

  it("hands the loaded tools to code that needs them directly", async () => {
    const fake = fakeRuntime();
    const { result } = renderHook(() => useLoadZamaSdk(), {
      wrapper: wrapperFor(loader({ status: "idle", load: async () => fake.runtime })),
    });
    await expect(result.current()).resolves.toBe(fake.runtime.sdk);
  });

  it("shows the reveal as still checking, not as needed, while the tools load", async () => {
    const { result } = renderHook(() => useRevealPermit(), {
      wrapper: wrapperFor(loader({ status: "loading" })),
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(result.current.status).toBe("checking");
  });

  it("fails loudly when used outside the providers", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() =>
      renderHook(() => useHasPermit({ contractAddresses: CONTRACTS }), {
        wrapper: ({ children }) => (
          <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
        ),
      })
    ).toThrow("useZama must be used inside the app providers.");
  });
});
