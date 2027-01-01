import { confidentialTokenAbi } from "@tintswap/contracts";
import { type Address, type Hex, decodeEventLog, encodeEventTopics, isAddressEqual } from "viem";

interface TransferMatch {
  token: Address;
  from: Address;
  to: Address;
}

interface ReceiptLog {
  address?: Address | null;
  topics: readonly Hex[];
  data: Hex;
}

const [TRANSFER_TOPIC] = encodeEventTopics({
  abi: confidentialTokenAbi,
  eventName: "ConfidentialTransfer",
});

export function transferHandle(logs: readonly ReceiptLog[], match: TransferMatch): Hex | null {
  for (const log of logs) {
    if (!log.address || !isAddressEqual(log.address, match.token)) continue;
    const [topic, ...rest] = log.topics;
    if (topic !== TRANSFER_TOPIC || rest.length < 3) continue;
    const { args } = decodeEventLog({
      abi: confidentialTokenAbi,
      eventName: "ConfidentialTransfer",
      topics: [topic, ...rest],
      data: log.data,
    });
    if (isAddressEqual(args.from, match.from) && isAddressEqual(args.to, match.to)) {
      return args.amount;
    }
  }
  return null;
}
