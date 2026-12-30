import { confidentialTokenAbi } from "@tintswap/contracts";
import { decodeEventLog, isAddressEqual, toEventSelector, type Address, type Hex } from "viem";

interface ReceiptLog {
  readonly address?: Address;
  readonly topics: readonly Hex[];
  readonly data: Hex;
}

const FINALIZED = toEventSelector("UnwrapFinalized(address,bytes32,bytes32,uint64)");

export function unshieldedAmount(
  logs: readonly ReceiptLog[],
  token: Address,
  receiver: Address
): bigint | null {
  for (const log of logs) {
    const [selector, ...rest] = log.topics;
    if (selector !== FINALIZED || !log.address || !isAddressEqual(log.address, token)) continue;
    const event = decodeEventLog({
      abi: confidentialTokenAbi,
      eventName: "UnwrapFinalized",
      topics: [selector, ...rest],
      data: log.data,
    });
    if (isAddressEqual(event.args.receiver, receiver)) return event.args.cleartextAmount;
  }
  return null;
}
