import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { Config } from "wagmi";
import { AppZamaProvider } from "./zama-provider";

const created = vi.hoisted(() => ({ params: null as null | Record<string, unknown> }));

vi.mock("@zama-fhe/react-sdk/wagmi", () => ({
  createConfig: (params: Record<string, unknown>) => {
    created.params = params;
    return {};
  },
}));
vi.mock("@zama-fhe/react-sdk", () => ({
  ZamaProvider: ({ children }: { children: ReactNode }) => children,
}));

describe("AppZamaProvider", () => {
  it("lets one reveal last a year, the longest Zama allows", () => {
    render(
      <AppZamaProvider wagmiConfig={{} as Config}>
        <span />
      </AppZamaProvider>
    );
    expect(created.params).toMatchObject({
      permitTTL: 365,
      transportKeyPairTTL: 365 * 24 * 60 * 60,
    });
  });
});
