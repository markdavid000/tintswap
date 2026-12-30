import type { Address, Hex, PublicClient, WalletClient } from "viem";
import {
  tintLimitOrdersAbi,
  tintPlansAbi,
  tintPricesAbi,
  tintProofsAbi,
  tintSwapPoolAbi,
} from "../exports/abis.js";

export interface KeeperTargets {
  pool: Address;
  plans: Address | null;
  limitOrders: Address | null;
  proofs: Address | null;
  feeds: Record<string, number>;
}

export interface KeeperDeps {
  fetchUpdate: (feeds: readonly number[]) => Promise<Hex>;
  finalizeProofs: ((proofIds: readonly bigint[]) => Promise<void>) | null;
}

export interface KeeperReport {
  ran: bigint[];
  tried: bigint[];
  closedPlans: bigint[];
  closedOrders: bigint[];
  pendingProofs: bigint[];
  failures: string[];
}

type Job = { kind: "run" | "try" | "close-plan" | "close-order"; id: bigint; tokens: Address[] };

function feedsFor(targets: KeeperTargets, tokens: readonly Address[]): number[] {
  const feeds = tokens.flatMap((token) => {
    const feed = targets.feeds[token.toLowerCase()];
    return feed === undefined ? [] : [feed];
  });
  return [...new Set(feeds)];
}

async function planJobs(publicClient: PublicClient, plans: Address, now: bigint): Promise<Job[]> {
  const ids = await publicClient.readContract({
    address: plans,
    abi: tintPlansAbi,
    functionName: "activePlans",
  });
  const jobs: Job[] = [];
  for (const id of ids) {
    const plan = await publicClient.readContract({
      address: plans,
      abi: tintPlansAbi,
      functionName: "planOf",
      args: [id],
    });
    const tokens = [plan.tokenIn, plan.tokenOut];
    if (now > plan.endsAt) jobs.push({ kind: "close-plan", id, tokens });
    else if (now >= plan.nextRunAt) jobs.push({ kind: "run", id, tokens });
  }
  return jobs;
}

async function orderJobs(publicClient: PublicClient, orders: Address, now: bigint): Promise<Job[]> {
  const ids = await publicClient.readContract({
    address: orders,
    abi: tintLimitOrdersAbi,
    functionName: "openOrders",
  });
  const jobs: Job[] = [];
  for (const id of ids) {
    const order = await publicClient.readContract({
      address: orders,
      abi: tintLimitOrdersAbi,
      functionName: "orderOf",
      args: [id],
    });
    const tokens = [order.tokenIn, order.tokenOut];
    jobs.push({ kind: now > order.expiresAt ? "close-order" : "try", id, tokens });
  }
  return jobs;
}

export async function runKeeper(
  publicClient: PublicClient,
  wallet: WalletClient,
  targets: KeeperTargets,
  deps: KeeperDeps
): Promise<KeeperReport> {
  const account = wallet.account;
  if (!account) throw new Error("The keeper wallet has no account.");
  const report: KeeperReport = {
    ran: [],
    tried: [],
    closedPlans: [],
    closedOrders: [],
    pendingProofs: [],
    failures: [],
  };
  const { timestamp: now } = await publicClient.getBlock({ blockTag: "latest" });
  const prices = await publicClient.readContract({
    address: targets.pool,
    abi: tintSwapPoolAbi,
    functionName: "prices",
  });
  const jobs = [
    ...(targets.plans ? await planJobs(publicClient, targets.plans, now) : []),
    ...(targets.limitOrders ? await orderJobs(publicClient, targets.limitOrders, now) : []),
  ];

  const withPrices = async (tokens: readonly Address[]) => {
    const feeds = feedsFor(targets, tokens);
    if (feeds.length === 0) return { updates: [] as Hex[], value: 0n };
    const updates = [await deps.fetchUpdate(feeds)];
    const value = await publicClient.readContract({
      address: prices,
      abi: tintPricesAbi,
      functionName: "pythUpdateFee",
      args: [updates],
    });
    return { updates, value };
  };

  const send = async (job: Job): Promise<Hex> => {
    const { chain } = wallet;
    if (job.kind === "close-plan" && targets.plans) {
      return wallet.writeContract({
        account,
        chain,
        address: targets.plans,
        abi: tintPlansAbi,
        functionName: "cancel",
        args: [job.id],
      });
    }
    if (job.kind === "close-order" && targets.limitOrders) {
      return wallet.writeContract({
        account,
        chain,
        address: targets.limitOrders,
        abi: tintLimitOrdersAbi,
        functionName: "cancel",
        args: [job.id],
      });
    }
    const { updates, value } = await withPrices(job.tokens);
    if (job.kind === "run" && targets.plans) {
      return wallet.writeContract({
        account,
        chain,
        address: targets.plans,
        abi: tintPlansAbi,
        functionName: "run",
        args: [job.id, updates],
        value,
      });
    }
    if (job.kind === "try" && targets.limitOrders) {
      return wallet.writeContract({
        account,
        chain,
        address: targets.limitOrders,
        abi: tintLimitOrdersAbi,
        functionName: "tryFill",
        args: [job.id, updates],
        value,
      });
    }
    throw new Error(`No contract for ${job.kind} ${job.id}.`);
  };

  const done: Record<Job["kind"], bigint[]> = {
    run: report.ran,
    try: report.tried,
    "close-plan": report.closedPlans,
    "close-order": report.closedOrders,
  };
  for (const job of jobs) {
    try {
      const hash = await send(job);
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error(`failed in ${hash}`);
      done[job.kind].push(job.id);
      console.log(`done: ${job.kind} ${job.id} (${hash}, ${receipt.gasUsed} gas)`);
    } catch (error) {
      const reason = error instanceof Error ? error.message.split("\n")[0] : String(error);
      report.failures.push(`${job.kind} ${job.id}: ${reason}`);
      console.error(`failed: ${job.kind} ${job.id}: ${reason}`);
    }
  }

  if (targets.proofs) {
    report.pendingProofs = [
      ...(await publicClient.readContract({
        address: targets.proofs,
        abi: tintProofsAbi,
        functionName: "pendingProofs",
      })),
    ];
    if (report.pendingProofs.length > 0 && deps.finalizeProofs) {
      await deps.finalizeProofs(report.pendingProofs);
      console.log(`asked to finalize ${report.pendingProofs.length} proofs`);
    }
  }
  if (jobs.length === 0) console.log("nothing due");
  return report;
}
