import { getAddress, isAddress } from "viem";
import { noderealApiKey } from "@/config/server-env";
import { walletRecords } from "@/lib/nodereal.server";
import type { WalletHistoryAnswer } from "@/lib/wallet-history";

const PRIVATE_CACHE = { "Cache-Control": "private, max-age=60" };

function answer(body: WalletHistoryAnswer, status = 200) {
  return Response.json(body, {
    status,
    headers: body.status === "ready" ? PRIVATE_CACHE : { "Cache-Control": "no-store" },
  });
}

export async function GET(request: Request) {
  const address = new URL(request.url).searchParams.get("address");
  if (!address || !isAddress(address, { strict: false })) {
    return Response.json({ error: "bad-address" }, { status: 400 });
  }
  const key = noderealApiKey();
  if (!key) return answer({ status: "unavailable", reason: "no-key" }, 503);
  try {
    const records = await walletRecords(getAddress(address), key, Date.now());
    return answer({ status: "ready", records });
  } catch (error) {
    console.error(
      "Wallet history failed.",
      error instanceof Error ? error.message.replaceAll(key, "[key]") : "unknown problem"
    );
    return answer({ status: "unavailable", reason: "provider-failed" }, 502);
  }
}
