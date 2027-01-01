import { act, fireEvent, render, screen } from "@testing-library/react";
import type * as Contracts from "@tintswap/contracts";
import { pad } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type AppToken, findToken } from "@/config/tokens";
import { proofsCopy } from "../copy";
import type { RawProof } from "../lib/proof";
import { ProofSharePage } from "./proof-share-page";

function requireToken(key: string): AppToken {
  const token = findToken(key);
  if (!token) throw new Error(`${key} is missing.`);
  return token;
}

const usdt = requireToken("USDT");

const HOLDER = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77" as const;
const PROOFS = "0x2222222222222222222222222222222222222222" as const;
const copy = proofsCopy.share;

const state = vi.hoisted(() => ({
  proofs: null as string | null,
  read: { data: undefined, isError: false } as { data: unknown; isError: boolean },
  refetch: vi.fn(),
  args: [] as unknown[],
  clipboard: vi.fn(() => Promise.resolve()),
}));

vi.mock("@tintswap/contracts", async (original) => {
  const real = await original<typeof Contracts>();
  return {
    ...real,
    bscTestnetDeployment: {
      ...real.bscTestnetDeployment,
      get proofs() {
        return state.proofs;
      },
    },
  };
});
vi.mock("wagmi", () => ({
  useReadContract: (options: { args: unknown[]; query: { enabled: boolean } }) => {
    state.args = options.args;
    return options.query.enabled
      ? { ...state.read, refetch: state.refetch }
      : { data: undefined, isError: false };
  },
}));
vi.mock("@/lib/notify", () => ({
  notify: { loading: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn(), dismiss: vi.fn() },
}));

function raw(overrides: Partial<RawProof> = {}): RawProof {
  return {
    holder: HOLDER,
    token: usdt.confidentialAddress,
    threshold: 1_000_000_000n,
    provenAt: 1_800_000_000n,
    checkedAt: 0n,
    finalized: false,
    result: false,
    answer: pad("0xab"),
    ...overrides,
  };
}

describe("ProofSharePage", () => {
  beforeEach(() => {
    state.proofs = PROOFS;
    state.read = { data: undefined, isError: false };
    state.refetch.mockReset();
    state.clipboard.mockClear();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: state.clipboard },
    });
  });

  it("says proofs are coming soon before they are set up", () => {
    state.proofs = null;
    render(<ProofSharePage id="1" />);
    expect(screen.getByText(proofsCopy.comingSoon)).toBeInTheDocument();
  });

  it("says when a link doesn't point to a proof", () => {
    const { unmount } = render(<ProofSharePage id="abc" />);
    expect(screen.getByText(copy.missing)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: copy.makeYourOwn })).toHaveAttribute("href", "/proofs");
    unmount();
    state.read = {
      data: raw({ holder: "0x0000000000000000000000000000000000000000" }),
      isError: false,
    };
    render(<ProofSharePage id="99" />);
    expect(screen.getByText(copy.missing)).toBeInTheDocument();
  });

  it("shows loading, then a retry when the read fails", () => {
    const { unmount } = render(<ProofSharePage id="1" />);
    expect(screen.getByRole("status", { name: copy.loading })).toBeInTheDocument();
    unmount();
    state.read = { data: undefined, isError: true };
    render(<ProofSharePage id="1" />);
    expect(screen.getByText(copy.failed)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: proofsCopy.retry }));
    expect(state.refetch).toHaveBeenCalled();
  });

  it("shows a proof still waiting, with who, what and when, but never a balance", () => {
    state.read = { data: raw(), isError: false };
    render(<ProofSharePage id="7" />);
    expect(state.args).toEqual([7n]);
    expect(screen.getByText(copy.waiting)).toBeInTheDocument();
    expect(screen.getByText(copy.waitingHelp)).toBeInTheDocument();
    expect(screen.getByText("0x300F…Ac77")).toBeInTheDocument();
    expect(screen.getByText("USDT")).toBeInTheDocument();
    expect(screen.getByText("1,000")).toBeInTheDocument();
  });

  it("shows the checked yes, and copies the link", async () => {
    state.read = {
      data: raw({ finalized: true, result: true, checkedAt: 1_800_000_060n }),
      isError: false,
    };
    render(<ProofSharePage id="7" />);
    expect(screen.getByText(copy.yes("1K", "USDT"))).toBeInTheDocument();
    expect(screen.queryByText(copy.trust)).not.toBeInTheDocument();
    fireEvent.mouseEnter(screen.getByRole("button", { name: copy.about }));
    expect(await screen.findByText(copy.trust)).toBeInTheDocument();
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: proofsCopy.copyLink }))
    );
    expect(state.clipboard).toHaveBeenCalledWith(`${window.location.origin}/proof/7`);
    expect(screen.getByRole("button", { name: proofsCopy.copied })).toBeInTheDocument();
  });

  it("shows the checked no", () => {
    state.read = { data: raw({ finalized: true, result: false }), isError: false };
    render(<ProofSharePage id="7" />);
    expect(screen.getByText(copy.no("1K", "USDT"))).toBeInTheDocument();
    expect(screen.queryByText(copy.yes("1K", "USDT"))).not.toBeInTheDocument();
  });

  it("tells the person when the link can't be copied", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    state.clipboard.mockRejectedValueOnce(new Error("denied"));
    state.read = { data: raw(), isError: false };
    render(<ProofSharePage id="7" />);
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: proofsCopy.copyLink }))
    );
    expect(screen.getByRole("button", { name: proofsCopy.copyLink })).toBeInTheDocument();
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
  });
});
