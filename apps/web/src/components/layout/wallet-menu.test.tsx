import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sharedCopy } from "@/components/shared/copy";
import type { WalletState } from "@/hooks/use-wallet";
import { layoutCopy } from "./copy";
import { WalletMenu } from "./wallet-menu";

const ME = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77";

const state = vi.hoisted(() => ({ wallet: { status: "disconnected" } as WalletState }));

vi.mock("@/lib/notify", () => ({ notify: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/use-wallet", () => ({
  useWallet: () => ({
    state: state.wallet,
    wallets: [{ id: "injected", name: "Browser wallet", icon: null }],
    activeWallet: null,
    isGuest: false,
    connecting: false,
    connect: vi.fn(),
    switching: false,
    switchNetwork: vi.fn(),
    disconnect: vi.fn(),
    forgetGuest: vi.fn(),
  }),
}));

describe("WalletMenu", () => {
  beforeEach(() => {
    state.wallet = { status: "disconnected" };
  });

  it("holds the address's place while the wallet comes back after a reload", () => {
    state.wallet = { status: "loading" };
    render(<WalletMenu />);
    expect(screen.queryByRole("button", { name: layoutCopy.connect })).not.toBeInTheDocument();
    expect(screen.getByRole("status", { name: sharedCopy.wallet.checking })).toHaveClass(
      "h-10",
      "rounded-full"
    );
  });

  it("offers to connect once it knows there is no wallet", () => {
    render(<WalletMenu />);
    expect(screen.getByRole("button", { name: layoutCopy.connect })).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows the short address once the wallet is back", () => {
    state.wallet = { status: "connected", address: ME };
    render(<WalletMenu />);
    expect(screen.getByRole("button", { name: layoutCopy.account })).toHaveTextContent(
      "0x300F…Ac77"
    );
  });
});
