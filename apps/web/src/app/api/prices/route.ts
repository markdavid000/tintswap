import { signedFeeds } from "@/config/tokens";
import { SignerMissingError, fetchSnapshot } from "@/lib/chainlink.server";
import { clientKey, createRateLimit } from "@/lib/rate-limit.server";

export const dynamic = "force-dynamic";

const KNOWN_FEEDS = new Set(signedFeeds.map((feed) => feed.feedId));
const allow = createRateLimit(120, 60_000);

function askedFeeds(asked: string): number[] {
  return [
    ...new Set(
      asked
        .split(",")
        .map((id) => Number(id.trim()))
        .filter((id) => Number.isInteger(id) && KNOWN_FEEDS.has(id))
    ),
  ].sort((a, b) => a - b);
}

export async function GET(request: Request) {
  if (!allow(clientKey(request))) {
    return Response.json({ error: "too-many-requests" }, { status: 429 });
  }
  const asked = new URL(request.url).searchParams.get("ids");
  const ids = asked === null ? null : askedFeeds(asked);
  if (ids !== null && ids.length === 0) return Response.json({ prices: {}, updates: [] });
  try {
    return Response.json(await fetchSnapshot(ids), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof SignerMissingError) console.error(error.message);
    else console.error("Price snapshot failed.", error);
    return Response.json({ error: "prices-unavailable" }, { status: 502 });
  }
}
