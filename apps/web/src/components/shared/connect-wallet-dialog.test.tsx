import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GUEST_CONNECTOR_ID } from "@/lib/guest-connector";
import { ConnectWalletDialog } from "./connect-wallet-dialog";
import { sharedCopy } from "./copy";

const WALLETS = [{ id: "io.metamask", name: "MetaMask", icon: null }];

function show(props: Partial<Parameters<typeof ConnectWalletDialog>[0]> = {}) {
  const onOpenChange = vi.fn();
  const onConnect = vi.fn();
  render(
    <ConnectWalletDialog
      open
      onOpenChange={onOpenChange}
      wallets={WALLETS}
      connecting={false}
      onConnect={onConnect}
      {...props}
    />
  );
  return { onOpenChange, onConnect };
}

describe("ConnectWalletDialog", () => {
  it("offers a test account next to the wallets, with a plain note", () => {
    show();
    expect(screen.getByRole("button", { name: "MetaMask" })).toBeEnabled();
    const option = screen.getByRole("button", { name: sharedCopy.wallet.guest.try });
    expect(option).toHaveAccessibleDescription(sharedCopy.wallet.guest.note);
  });

  it("starts the test account and closes", () => {
    const { onOpenChange, onConnect } = show();
    fireEvent.click(screen.getByRole("button", { name: sharedCopy.wallet.guest.try }));
    expect(onConnect).toHaveBeenCalledWith(GUEST_CONNECTOR_ID);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("offers the test account when no wallet is installed", () => {
    show({ wallets: [] });
    expect(screen.getByText(sharedCopy.wallet.none)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: sharedCopy.wallet.guest.try })).toBeEnabled();
  });

  it("waits while a connection is already starting", () => {
    show({ connecting: true });
    expect(screen.getByRole("button", { name: sharedCopy.wallet.guest.try })).toBeDisabled();
  });
});
