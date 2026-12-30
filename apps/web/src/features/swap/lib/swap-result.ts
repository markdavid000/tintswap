import { type RawLog, decodeConfidentialTransfer } from "@zama-fhe/sdk";
import { type Address, type Hex, isAddressEqual } from "viem";

interface TransferMatch {
  token: Address;
  from: Address;
  to: Address;
}

export function transferHandle(logs: readonly RawLog[], match: TransferMatch): Hex | null {
  for (const log of logs) {
    if (!log.address || !isAddressEqual(log.address, match.token)) continue;
    const transfer = decodeConfidentialTransfer(log);
    if (!transfer) continue;
    if (isAddressEqual(transfer.from, match.from) && isAddressEqual(transfer.to, match.to)) {
      return transfer.encryptedAmount;
    }
  }
  return null;
}
