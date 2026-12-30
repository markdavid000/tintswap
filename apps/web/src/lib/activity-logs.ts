import {
  createPublicClient,
  encodeEventTopics,
  formatLog,
  http,
  numberToHex,
  pad,
  type Address,
  type Log,
  type RpcLog,
} from "viem";
import { bscTestnetDeployment, tintFaucetAbi, tintSwapPoolAbi } from "@tintswap/contracts";
import { appChain, HISTORY_RPC_URL, HISTORY_SPAN, HISTORY_SPANS } from "@/config/chain";
import { ACTIVITY_EVENTS } from "./activity";

const historyClient = createPublicClient({
  chain: appChain,
  transport: http(HISTORY_RPC_URL, { retryCount: 0 }),
});

const ATTEMPTS = 2;
const PIECES = 10n;
const SETTLED_BLOCKS = 50n;

function cacheKey(user: Address) {
  return `tintswap:history:${user.toLowerCase()}`;
}

function readCache(user: Address): Record<string, RpcLog[]> {
  const raw = window.localStorage.getItem(cacheKey(user));
  if (raw === null) return {};
  const parsed: unknown = JSON.parse(raw);
  return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
    ? (parsed as Record<string, RpcLog[]>)
    : {};
}

function writeCache(user: Address, spans: Record<string, RpcLog[]>) {
  window.localStorage.setItem(cacheKey(user), JSON.stringify(spans));
}

const EVENT_TOPICS = ACTIVITY_EVENTS.map((eventName) => {
  const [topic] =
    eventName === "Swapped"
      ? encodeEventTopics({ abi: tintSwapPoolAbi, eventName })
      : encodeEventTopics({ abi: tintFaucetAbi, eventName });
  return topic;
});

async function withAttempts<T>(read: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await read();
    } catch (error) {
      if (attempt >= ATTEMPTS) throw error;
    }
  }
}

async function readRange(user: Address, fromBlock: bigint, toBlock: bigint): Promise<RpcLog[]> {
  const logs = await withAttempts(() =>
    historyClient.request({
      method: "eth_getLogs",
      params: [
        {
          address: [bscTestnetDeployment.pool, bscTestnetDeployment.faucet],
          topics: [EVENT_TOPICS, pad(user.toLowerCase() as Address)],
          fromBlock: numberToHex(fromBlock),
          toBlock: numberToHex(toBlock),
        },
      ],
    })
  );
  return logs as RpcLog[];
}

async function readSpan(
  user: Address,
  fromBlock: bigint,
  toBlock: bigint
): Promise<{ logs: RpcLog[]; complete: boolean }> {
  try {
    return { logs: await readRange(user, fromBlock, toBlock), complete: true };
  } catch {
    const size = (toBlock - fromBlock + 1n + PIECES - 1n) / PIECES;
    const pieces = await Promise.allSettled(
      Array.from({ length: Number(PIECES) }, (_, index) => {
        const start = fromBlock + BigInt(index) * size;
        const end = start + size - 1n < toBlock ? start + size - 1n : toBlock;
        return start > toBlock ? Promise.resolve([]) : readRange(user, start, end);
      })
    );
    if (pieces.every((piece) => piece.status === "rejected")) throw pieces[0].reason;
    return {
      logs: pieces.flatMap((piece) => (piece.status === "fulfilled" ? piece.value : [])),
      complete: pieces.every((piece) => piece.status === "fulfilled"),
    };
  }
}

export async function fetchActivityLogs(user: Address): Promise<Log[]> {
  const latest = await withAttempts(() => historyClient.getBlockNumber());
  const top = latest / HISTORY_SPAN;
  const spans = Array.from({ length: Number(HISTORY_SPANS) }, (_, index) => {
    const fromBlock = (top - BigInt(index)) * HISTORY_SPAN;
    const end = fromBlock + HISTORY_SPAN - 1n;
    return { fromBlock, toBlock: end < latest ? end : latest };
  }).filter(({ toBlock }) => toBlock >= bscTestnetDeployment.startBlock);
  const cache = readCache(user);
  const kept: Record<string, RpcLog[]> = {};
  const pages = await Promise.all(
    spans.map(async ({ fromBlock, toBlock }) => {
      const key = fromBlock.toString();
      const cached = cache[key];
      if (Array.isArray(cached)) {
        kept[key] = cached;
        return cached;
      }
      const { logs, complete } = await readSpan(user, fromBlock, toBlock);
      if (complete && toBlock + SETTLED_BLOCKS < latest) kept[key] = logs;
      return logs;
    })
  );
  writeCache(user, kept);
  return pages.flat().map((log) => formatLog(log));
}
