import {
  type Address,
  type PublicClient,
  type WalletClient,
  formatEther,
  parseAbi,
  parseAbiItem,
} from "viem";
import { TOP_UP } from "../config/top-up.js";
import { type TopUpPlan, planTopUp, poolWindow } from "./top-up-plan.js";

export interface TopUpTargets {
  faucet: Address;
  pool: Address;
  relayer: Address | null;
  keeper?: Address | null;
  wbnb: Address;
  cwbnb: Address;
}

const WBNB = parseAbi([
  "function deposit() payable",
  "function approve(address spender, uint256 amount) returns (bool)",
]);
const WRAPPER = parseAbi(["function wrap(address to, uint256 amount)"]);
const TRANSFER = parseAbiItem(
  "event Transfer(address indexed from, address indexed to, uint256 value)"
);

async function wrappedSince(
  publicClient: PublicClient,
  funder: Address,
  targets: TopUpTargets,
  start: bigint
): Promise<boolean> {
  const latest = await publicClient.getBlock({ blockTag: "latest" });
  const seconds = latest.timestamp > start ? latest.timestamp - start : 0n;
  const back = (seconds * 1000n) / TOP_UP.minBlockMilliseconds + 1n;
  const first = latest.number > back ? latest.number - back : 0n;
  for (let to = latest.number; to >= first; to -= TOP_UP.maxLogBlocks) {
    const from = to - TOP_UP.maxLogBlocks + 1n > first ? to - TOP_UP.maxLogBlocks + 1n : first;
    const logs = await publicClient.getLogs({
      address: targets.wbnb,
      event: TRANSFER,
      args: { from: funder, to: targets.cwbnb },
      fromBlock: from,
      toBlock: to,
    });
    for (const log of logs) {
      const block = await publicClient.getBlock({ blockNumber: log.blockNumber });
      if (block.timestamp >= start) return true;
    }
    if (from === first) break;
  }
  return false;
}

async function send(publicClient: PublicClient, hash: `0x${string}`, what: string) {
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`${what} failed in ${hash}.`);
  console.log(`done: ${what} (${hash})`);
}

export async function runTopUp(
  publicClient: PublicClient,
  wallet: WalletClient,
  targets: TopUpTargets
): Promise<TopUpPlan> {
  const account = wallet.account;
  if (!account) throw new Error("The funding wallet has no account.");
  const { timestamp } = await publicClient.getBlock({ blockTag: "latest" });
  const window = poolWindow(timestamp);
  const poolDue =
    window.open && !(await wrappedSince(publicClient, account.address, targets, window.start));
  const funding = await publicClient.getBalance({ address: account.address });
  const faucet = await publicClient.getBalance({ address: targets.faucet });
  const relayer = targets.relayer
    ? await publicClient.getBalance({ address: targets.relayer })
    : null;
  const keeperAddress = targets.keeper ?? null;
  const keeper = keeperAddress ? await publicClient.getBalance({ address: keeperAddress }) : null;
  const plan = planTopUp({ funding, faucet, relayer, keeper, poolDue });
  console.log(
    `funding wallet ${formatEther(funding)}, faucet ${formatEther(faucet)}, relayer ${
      relayer === null ? "not set" : formatEther(relayer)
    }, keeper ${keeper === null ? "not set" : formatEther(keeper)}, pool top-up ${window.open ? (poolDue ? "due" : "already done this week") : "not due"}`
  );

  if (plan.faucet > 0n) {
    const hash = await wallet.sendTransaction({
      account,
      chain: wallet.chain,
      to: targets.faucet,
      value: plan.faucet,
    });
    await send(publicClient, hash, `sent ${formatEther(plan.faucet)} test BNB to the faucet`);
  }
  if (targets.relayer && plan.relayer > 0n) {
    const hash = await wallet.sendTransaction({
      account,
      chain: wallet.chain,
      to: targets.relayer,
      value: plan.relayer,
    });
    await send(publicClient, hash, `sent ${formatEther(plan.relayer)} test BNB to the relayer`);
  }
  if (keeperAddress && plan.keeper > 0n) {
    const hash = await wallet.sendTransaction({
      account,
      chain: wallet.chain,
      to: keeperAddress,
      value: plan.keeper,
    });
    await send(publicClient, hash, `sent ${formatEther(plan.keeper)} test BNB to the keeper`);
  }
  if (plan.pool > 0n) {
    const { chain } = wallet;
    const deposit = await wallet.writeContract({
      account,
      chain,
      address: targets.wbnb,
      abi: WBNB,
      functionName: "deposit",
      value: plan.pool,
    });
    await send(publicClient, deposit, "wrapped test BNB into WBNB");
    const approve = await wallet.writeContract({
      account,
      chain,
      address: targets.wbnb,
      abi: WBNB,
      functionName: "approve",
      args: [targets.cwbnb, plan.pool],
    });
    await send(publicClient, approve, "approved the confidential BNB token");
    const wrap = await wallet.writeContract({
      account,
      chain,
      address: targets.cwbnb,
      abi: WRAPPER,
      functionName: "wrap",
      args: [targets.pool, plan.pool],
    });
    await send(
      publicClient,
      wrap,
      `added ${formatEther(plan.pool)} test BNB to the pool's hidden reserve`
    );
  }
  if (plan.faucet === 0n && plan.relayer === 0n && plan.keeper === 0n && plan.pool === 0n)
    console.log("nothing to send");
  return plan;
}
