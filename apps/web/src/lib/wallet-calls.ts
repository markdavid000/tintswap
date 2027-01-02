import { confidentialTokenAbi } from "@tintswap/contracts";
import { type Address, type Hex, encodeFunctionData, erc20Abi } from "viem";
import type { Config } from "wagmi";
import { readContract } from "wagmi/actions";

const OPERATOR_SECONDS = 365 * 24 * 60 * 60;

export interface WalletCall {
  to: Address;
  data: Hex;
  value?: bigint;
}

export function operatorUntil() {
  return Math.floor(Date.now() / 1000) + OPERATOR_SECONDS;
}

export async function missingOperators(
  config: Config,
  input: { owner: Address; spender: Address; tokens: readonly Address[] }
): Promise<Address[]> {
  const allowed = await Promise.all(
    input.tokens.map((token) =>
      readContract(config, {
        address: token,
        abi: confidentialTokenAbi,
        functionName: "isOperator",
        args: [input.owner, input.spender],
      })
    )
  );
  return input.tokens.filter((_, index) => !allowed[index]);
}

export function operatorCall(token: Address, spender: Address): WalletCall {
  return {
    to: token,
    data: encodeFunctionData({
      abi: confidentialTokenAbi,
      functionName: "setOperator",
      args: [spender, operatorUntil()],
    }),
  };
}

export async function shieldCalls(
  config: Config,
  input: { owner: Address; wrapper: Address; underlying: Address; amount: bigint }
): Promise<WalletCall[]> {
  const allowance = await readContract(config, {
    address: input.underlying,
    abi: erc20Abi,
    functionName: "allowance",
    args: [input.owner, input.wrapper],
  });
  const approve = (amount: bigint): WalletCall => ({
    to: input.underlying,
    data: encodeFunctionData({
      abi: erc20Abi,
      functionName: "approve",
      args: [input.wrapper, amount],
    }),
  });
  const approvals =
    allowance >= input.amount
      ? []
      : allowance > 0n
        ? [approve(0n), approve(input.amount)]
        : [approve(input.amount)];
  return [
    ...approvals,
    {
      to: input.wrapper,
      data: encodeFunctionData({
        abi: confidentialTokenAbi,
        functionName: "wrap",
        args: [input.owner, input.amount],
      }),
    },
  ];
}
