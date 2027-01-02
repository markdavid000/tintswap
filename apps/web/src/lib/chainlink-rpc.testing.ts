import { encodeFunctionResult, type Hex, multicall3Abi, parseAbi } from "viem";

const aggregatorAbi = parseAbi([
  "function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)",
]);

export interface FakeRound {
  answer: bigint;
  updatedAt: bigint;
}

export function multicallAnswer(rounds: readonly (FakeRound | null)[]): Hex {
  return encodeFunctionResult({
    abi: multicall3Abi,
    functionName: "aggregate3",
    result: rounds.map((round) =>
      round
        ? {
            success: true,
            returnData: encodeFunctionResult({
              abi: aggregatorAbi,
              functionName: "latestRoundData",
              result: [1n, round.answer, round.updatedAt, round.updatedAt, 1n],
            }),
          }
        : { success: false, returnData: "0x" as const }
    ),
  });
}

export function rpcServer(answer: (url: string) => Hex | number) {
  const calls: string[] = [];
  const fetcher = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push(url);
    const body: unknown = JSON.parse(String(init?.body));
    const id = typeof body === "object" && body !== null && "id" in body ? body.id : 0;
    const result = answer(url);
    if (typeof result === "number") return new Response("unavailable", { status: result });
    return Response.json({ jsonrpc: "2.0", id, result });
  };
  return { calls, fetcher };
}
