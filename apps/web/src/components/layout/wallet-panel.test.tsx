import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { layoutCopy } from "./copy";
import type { WalletView } from "./use-wallet-menu";
import { WalletPanel } from "./wallet-panel";

const ADDRESS = "0x300F00000000000000000000000000000000Ac77";

function Harness(props: { onCopy: () => void; onDisconnect: () => void }) {
  const [view, setView] = useState<WalletView>("home");
  return (
    <Dialog open>
      <DialogContent>
        <WalletPanel
          address={ADDRESS}
          activeWallet={null}
          view={view}
          onView={setView}
          onCopy={props.onCopy}
          onSwitchWallet={vi.fn()}
          onDisconnect={props.onDisconnect}
        />
      </DialogContent>
    </Dialog>
  );
}

describe("WalletPanel", () => {
  it("shows the address, test mode and the main actions", () => {
    render(<Harness onCopy={vi.fn()} onDisconnect={vi.fn()} />);
    expect(screen.getByText(layoutCopy.testnet)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /0x300F…Ac77/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: layoutCopy.receive })).toBeEnabled();
    expect(screen.getByRole("button", { name: new RegExp(layoutCopy.send) })).toBeDisabled();
  });

  it("opens settings and changes the theme", () => {
    render(<Harness onCopy={vi.fn()} onDisconnect={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.settings }));
    const dark = screen.getByRole("radio", { name: layoutCopy.themeDark });
    fireEvent.click(dark);
    expect(dark).toHaveAttribute("aria-checked", "true");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: layoutCopy.themeLight }));
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.back }));
    expect(screen.getByRole("button", { name: layoutCopy.receive })).toBeInTheDocument();
  });

  it("copies from the receive view and disconnects from the power menu", () => {
    const onCopy = vi.fn();
    const onDisconnect = vi.fn();
    render(<Harness onCopy={onCopy} onDisconnect={onDisconnect} />);
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.receive }));
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.copyAddress }));
    expect(onCopy).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.back }));
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.walletOptions }));
    fireEvent.click(screen.getByRole("button", { name: layoutCopy.disconnect }));
    expect(onDisconnect).toHaveBeenCalled();
  });
});
