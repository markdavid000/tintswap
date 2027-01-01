import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { tintProofsAbi } from "@tintswap/contracts";
import type * as Contracts from "@tintswap/contracts";
import { encodeAbiParameters, encodeEventTopics, pad } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type AppToken, findToken } from "@/config/tokens";
import type { BalanceCodes } from "@/hooks/use-balance-codes";
import type { RecentActivity } from "@/hooks/use-recent-activity";
import { sharedCopy } from "@/components/shared/copy";
import type { WalletState } from "@/hooks/use-wallet";
import type { Activity } from "@/lib/activity";
import { proofsCopy } from "../copy";
import type { RawProof } from "../lib/proof";
import { ProofsPage } from "./proofs-page";

function requireToken(key: string): AppToken {
  const token = findToken(key);
  if (!token) throw new Error(`${key} is missing.`);
  return token;
}

const usdt = requireToken("USDT");
const btc = requireToken("BTC");

const ME = "0x300Fc4641844Fa7014d7eB154dC399c58B14Ac77" as const;
const PROOFS = "0x2222222222222222222222222222222222222222" as const;
const BALANCE_CODE = pad("0xba1a");

type ReadResult = { data: unknown; isError: boolean; isPlaceholderData?: boolean };

const state = vi.hoisted(() => ({
  proofs: null as string | null,
  wallet: { status: "disconnected" } as WalletState,
  switchNetwork: vi.fn(),
  codes: { status: "none" } as BalanceCodes,
  activity: { status: "loading" } as RecentActivity,
  proof: { data: undefined, isError: false } as ReadResult,
  mine: { data: undefined, isError: false } as ReadResult,
  refetchMine: vi.fn(),
  read: vi.fn(),
  simulate: vi.fn(),
  write: vi.fn(),
  wait: vi.fn(),
  record: vi.fn(() => Promise.resolve()),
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
vi.mock("@/hooks/use-wallet", () => ({
  useWallet: () => ({
    state: state.wallet,
    wallets: [],
    connecting: false,
    connect: vi.fn(),
    switchNetwork: state.switchNetwork,
  }),
}));
vi.mock("@/hooks/use-balance-codes", () => ({ useBalanceCodes: () => state.codes }));
vi.mock("@/hooks/use-recent-activity", () => ({
  useRecentActivity: () => state.activity,
  useRecordActivity: () => state.record,
}));
vi.mock("@/components/shared/token-picker", () => ({ TokenPicker: () => null }));
vi.mock("wagmi", () => ({
  useConfig: () => ({}),
  useConnection: () => ({ status: "connected", address: ME, chainId: 97 }),
  useReadContract: (options: { query: { enabled: boolean } }) =>
    options.query.enabled ? { ...state.proof, refetch: vi.fn() } : { data: undefined },
  useReadContracts: () => ({ ...state.mine, refetch: state.refetchMine }),
}));
vi.mock("wagmi/actions", () => ({
  readContract: state.read,
  simulateContract: state.simulate,
  writeContract: state.write,
  waitForTransactionReceipt: state.wait,
  estimateFeesPerGas: async () => ({ maxFeePerGas: 2n, maxPriorityFeePerGas: 1n }),
}));
vi.mock("@/lib/notify", () => ({
  notify: { loading: vi.fn(), success: vi.fn(), error: vi.fn(), info: vi.fn(), dismiss: vi.fn() },
}));

function raw(overrides: Partial<RawProof> = {}): RawProof {
  return {
    holder: ME,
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

function proofEntry(proofId: bigint, hash: `0x${string}`): Activity {
  return {
    kind: "proof",
    hash,
    time: 1_800_000_000,
    tokens: [usdt],
    threshold: 1_000_000_000n,
    proofId,
  };
}

const openMine = () => fireEvent.click(screen.getByRole("radio", { name: proofsCopy.tabs.mine }));
const createButton = () => screen.getByRole("button", { name: proofsCopy.button.prove });

describe("ProofsPage", () => {
  beforeEach(() => {
    state.proofs = PROOFS;
    state.wallet = { status: "connected", address: ME };
    state.codes = { status: "ready", held: [{ token: usdt, code: BALANCE_CODE }] };
    state.activity = { status: "ready", entries: [], checkedAt: 0 };
    state.proof = { data: undefined, isError: false };
    state.mine = { data: undefined, isError: false };
    state.refetchMine.mockReset();
    state.switchNetwork.mockReset();
    state.read.mockReset();
    state.simulate.mockReset().mockResolvedValue({});
    state.write.mockReset();
    state.wait.mockReset();
    state.clipboard.mockClear();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: state.clipboard },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 200 }))
    );
  });

  it("says balance proofs are coming soon before they are set up on the network", () => {
    state.proofs = null;
    render(<ProofsPage />);
    expect(screen.getByText(proofsCopy.comingSoon)).toBeInTheDocument();
    expect(screen.getByText(proofsCopy.intro)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: proofsCopy.formLabel })).not.toBeInTheDocument();
  });

  it("holds the page while the wallet comes back after a reload, without asking to connect", () => {
    state.wallet = { status: "loading" };
    render(<ProofsPage />);
    fireEvent.change(screen.getByLabelText(proofsCopy.amountField), { target: { value: "5" } });
    expect(screen.queryByText(proofsCopy.connectTitle)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: proofsCopy.connect })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: sharedCopy.wallet.checking })).toBeDisabled();
    expect(screen.getByRole("status", { name: sharedCopy.wallet.checking })).toBeInTheDocument();
  });

  it("asks for a wallet, or the right network", () => {
    state.wallet = { status: "disconnected" };
    const { unmount } = render(<ProofsPage />);
    fireEvent.change(screen.getByLabelText(proofsCopy.amountField), { target: { value: "5" } });
    expect(screen.getAllByRole("button", { name: proofsCopy.connect })).toHaveLength(2);
    expect(screen.getByText(proofsCopy.connectTitle)).toBeInTheDocument();
    unmount();
    state.wallet = { status: "wrong-network", address: ME };
    render(<ProofsPage />);
    fireEvent.change(screen.getByLabelText(proofsCopy.amountField), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: proofsCopy.button.switchNetwork }));
    expect(state.switchNetwork).toHaveBeenCalled();
  });

  it("guides the amount and sends people without a hidden balance to shield first", () => {
    render(<ProofsPage />);
    expect(screen.getByRole("button", { name: proofsCopy.button.enterAmount })).toBeDisabled();
    const field = screen.getByLabelText(proofsCopy.amountField);
    fireEvent.change(field, { target: { value: "abc" } });
    expect(field).toHaveValue("");
    fireEvent.change(field, { target: { value: "99999999999999999999" } });
    expect(screen.getByRole("button", { name: proofsCopy.button.tooMuch })).toBeDisabled();
    fireEvent.change(field, { target: { value: "1000" } });
    expect(createButton()).toBeEnabled();
    state.codes = { status: "ready", held: [{ token: btc, code: BALANCE_CODE }] };
    fireEvent.change(field, { target: { value: "100" } });
    expect(screen.getByRole("link", { name: proofsCopy.button.noBalance("USDT") })).toHaveAttribute(
      "href",
      "/shield"
    );
  });

  it("waits for the balance check, and offers a retry when it fails", () => {
    const retry = vi.fn();
    state.codes = { status: "loading" };
    const { unmount } = render(<ProofsPage />);
    fireEvent.change(screen.getByLabelText(proofsCopy.amountField), { target: { value: "5" } });
    expect(screen.getByRole("button", { name: proofsCopy.button.checking })).toBeDisabled();
    unmount();
    state.codes = { status: "failed", retry };
    render(<ProofsPage />);
    fireEvent.change(screen.getByLabelText(proofsCopy.amountField), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: proofsCopy.button.checkFailed }));
    expect(retry).toHaveBeenCalled();
  });

  it("creates the proof and shows it waiting to be checked with a share link", async () => {
    state.read.mockImplementation(async (_config: unknown, request: { functionName: string }) =>
      request.functionName === "isAllowed" ? true : BALANCE_CODE
    );
    state.write.mockResolvedValue("0xb2");
    state.wait.mockResolvedValue({
      status: "success",
      logs: [
        {
          address: PROOFS,
          topics: encodeEventTopics({
            abi: tintProofsAbi,
            eventName: "ProofRequested",
            args: { proofId: 9n, holder: ME, token: usdt.confidentialAddress },
          }),
          data: encodeAbiParameters([{ type: "uint64" }, { type: "bytes32" }], [1n, pad("0x1")]),
        },
      ],
    });
    state.proof = { data: raw(), isError: false };
    render(<ProofsPage />);
    fireEvent.change(screen.getByLabelText(proofsCopy.amountField), { target: { value: "1000" } });
    await act(async () => fireEvent.click(createButton()));
    const latest = await screen.findByRole("region", { name: proofsCopy.latestTitle });
    expect(within(latest).getByText(proofsCopy.claim("1K", "USDT"))).toHaveAttribute(
      "title",
      proofsCopy.claim("1,000", "USDT")
    );
    expect(within(latest).getByText(proofsCopy.verdict.waiting)).toBeInTheDocument();
    expect(within(latest).getByText(proofsCopy.latestWaiting)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: proofsCopy.formLabel })).not.toBeInTheDocument();
    expect(within(latest).getByRole("link", { name: /Open/ })).toHaveAttribute("href", "/proof/9");
    await act(async () =>
      fireEvent.click(within(latest).getByRole("button", { name: /Copy link/ }))
    );
    expect(state.clipboard).toHaveBeenCalledWith(`${window.location.origin}/proof/9`);
    expect(within(latest).getByRole("button", { name: proofsCopy.copied })).toBeInTheDocument();
    fireEvent.click(within(latest).getByRole("button", { name: proofsCopy.another }));
    expect(screen.getByLabelText(proofsCopy.amountField)).toHaveValue("");
  });

  it("lists my proofs with their answers, and handles loading, empty and failure", () => {
    state.activity = { status: "loading" };
    const { unmount } = render(<ProofsPage />);
    expect(screen.queryByRole("region", { name: proofsCopy.mineTitle })).not.toBeInTheDocument();
    openMine();
    expect(screen.getByRole("status", { name: proofsCopy.mineTitle })).toBeInTheDocument();
    unmount();

    state.activity = { status: "ready", entries: [], checkedAt: 0 };
    const empty = render(<ProofsPage />);
    openMine();
    expect(screen.getByText(proofsCopy.mineEmpty)).toBeInTheDocument();
    empty.unmount();

    state.activity = {
      status: "ready",
      entries: [proofEntry(1n, `0x${"1".repeat(64)}`), proofEntry(2n, `0x${"2".repeat(64)}`)],
      checkedAt: 0,
    };
    state.mine = { data: undefined, isError: true };
    const failed = render(<ProofsPage />);
    openMine();
    fireEvent.click(screen.getByRole("button", { name: proofsCopy.retry }));
    expect(state.refetchMine).toHaveBeenCalled();
    failed.unmount();

    state.mine = {
      data: [
        {
          status: "success",
          result: raw({ finalized: true, result: true, checkedAt: 1_800_000_100n }),
        },
        { status: "success", result: raw({ finalized: true, result: false }) },
      ],
      isError: false,
    };
    render(<ProofsPage />);
    openMine();
    const list = screen.getByRole("region", { name: proofsCopy.mineTitle });
    expect(within(list).getByText(proofsCopy.verdict.yes)).toBeInTheDocument();
    expect(within(list).getByText(proofsCopy.verdict.no)).toBeInTheDocument();
    expect(
      within(list)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"))
    ).toEqual(["/proof/1", "/proof/2"]);
  });

  it("shows the tabs only with a wallet, opening on a new proof", () => {
    state.wallet = { status: "disconnected" };
    const { unmount } = render(<ProofsPage />);
    expect(screen.queryByRole("radio", { name: proofsCopy.tabs.mine })).not.toBeInTheDocument();
    unmount();
    state.wallet = { status: "connected", address: ME };
    render(<ProofsPage />);
    expect(screen.getByRole("radio", { name: proofsCopy.tabs.create })).toBeChecked();
    expect(screen.getByRole("region", { name: proofsCopy.formLabel })).toBeInTheDocument();
    openMine();
    expect(screen.queryByRole("region", { name: proofsCopy.formLabel })).not.toBeInTheDocument();
  });

  it("says plainly when the new proof is checked yes or no", async () => {
    state.read.mockImplementation(async (_config: unknown, request: { functionName: string }) =>
      request.functionName === "isAllowed" ? false : BALANCE_CODE
    );
    state.write.mockResolvedValue("0xb3");
    state.wait.mockResolvedValue({
      status: "success",
      logs: [
        {
          address: PROOFS,
          topics: encodeEventTopics({
            abi: tintProofsAbi,
            eventName: "ProofRequested",
            args: { proofId: 4n, holder: ME, token: usdt.confidentialAddress },
          }),
          data: encodeAbiParameters([{ type: "uint64" }, { type: "bytes32" }], [1n, pad("0x1")]),
        },
      ],
    });
    state.proof = {
      data: raw({ finalized: true, result: true, checkedAt: 1_800_000_060n }),
      isError: false,
    };
    render(<ProofsPage />);
    fireEvent.change(screen.getByLabelText(proofsCopy.amountField), { target: { value: "1000" } });
    await act(async () => fireEvent.click(createButton()));
    expect(state.write).toHaveBeenCalledTimes(2);
    const latest = await screen.findByRole("region", { name: proofsCopy.latestTitle });
    expect(within(latest).getByText(proofsCopy.latestYes)).toBeInTheDocument();
  });
});
