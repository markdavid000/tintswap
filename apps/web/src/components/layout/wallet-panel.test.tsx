import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CURRENCY_KEY } from "@/config/currency";
import { layoutCopy } from "./copy";
import type { WalletView } from "./use-wallet-menu";
import { WalletPanel } from "./wallet-panel";

const ADDRESS = "0x300F00000000000000000000000000000000Ac77";

function Harness(props: { onCopy: () => void; onDisconnect: () => void }) {
  const [view, setView] = useState<WalletView>("home");
  const [open, setOpen] = useState(false);
  return (
    <WalletPanel
      address={ADDRESS}
      activeWallet={null}
      view={view}
      onView={setView}
      power={{ open, setOpen, hold: () => setOpen(true), release: vi.fn() }}
      onCopy={props.onCopy}
      onSwitchWallet={vi.fn()}
      onDisconnect={props.onDisconnect}
    />
  );
}

describe("WalletPanel", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
  });

  it("shows test mode, the address and the main actions", () => {
    render(<Harness onCopy={vi.fn()} onDisconnect={vi.fn()} />);
    expect(screen.getByText(layoutCopy.testnet)).toBeInTheDocument();
    expect(screen.getByText("0x300F…Ac77")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: layoutCopy.receive })).toBeEnabled();
    expect(screen.getByRole("button", { name: new RegExp(layoutCopy.send) })).toBeDisabled();
    expect(screen.getByRole("region", { name: layoutCopy.recentActivity })).toHaveTextContent(
      layoutCopy.noActivity
    );
  });

  it("changes the theme and the local currency in settings", () => {
    render(<Harness onCopy={vi.fn()} onDisconnect={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.settings }));
    fireEvent.click(screen.getByRole("radio", { name: layoutCopy.themeDark }));
    expect(screen.getByRole("radio", { name: layoutCopy.themeDark })).toHaveAttribute(
      "aria-checked",
      "true"
    );
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: layoutCopy.currencyNames.EUR }));
    expect(window.localStorage.getItem(CURRENCY_KEY)).toBe("EUR");
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.back }));
    expect(screen.getByRole("button", { name: layoutCopy.receive })).toBeInTheDocument();
  });

  it("copies the address and disconnects from the power menu", () => {
    const onCopy = vi.fn();
    const onDisconnect = vi.fn();
    render(<Harness onCopy={onCopy} onDisconnect={onDisconnect} />);
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.copyAddress }));
    expect(onCopy).toHaveBeenCalledTimes(1);
    fireEvent.pointerEnter(screen.getByRole("button", { name: layoutCopy.walletOptions }));
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.disconnect }));
    expect(onDisconnect).toHaveBeenCalled();
  });
});
