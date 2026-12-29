import { getAddress, isAddress } from "viem";
import { relayFeeDrip } from "@/lib/relayer.server";

export const dynamic = "force-dynamic";

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

function addressFrom(text: string): `0x${string}` | null {
  const body = parse(text);
  if (typeof body !== "object" || body === null || !("address" in body)) return null;
  const { address } = body;
  return typeof address === "string" && isAddress(address) ? getAddress(address) : null;
}

export async function POST(request: Request) {
  const address = addressFrom(await request.text());
  if (!address) return Response.json({ error: "bad-address" }, { status: 400 });
  try {
    const outcome = await relayFeeDrip(address);
    if (outcome.kind === "sent") return Response.json({ hash: outcome.hash });
    if (outcome.kind === "refused") {
      return Response.json({ error: "refused", errorName: outcome.errorName }, { status: 409 });
    }
    return Response.json({ error: "relayer-unavailable" }, { status: 503 });
  } catch (error) {
    console.error("Fee drip relay failed.", error);
    return Response.json({ error: "relay-failed" }, { status: 502 });
  }
}
