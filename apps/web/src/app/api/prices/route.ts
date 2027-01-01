import { pythPriceIds } from "@/config/tokens";
import { fetchSnapshot } from "@/lib/pyth.server";

export const dynamic = "force-dynamic";

const KNOWN_IDS = new Set(pythPriceIds.map((id) => id.toLowerCase()));

export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams.get("ids");
  const ids = asked
    ? [...new Set(asked.split(",").map((id) => id.toLowerCase()))].filter((id) => KNOWN_IDS.has(id))
    : [...KNOWN_IDS];
  if (ids.length === 0) return Response.json({ prices: {}, updates: [] });
  try {
    return Response.json(await fetchSnapshot(ids, asked !== null), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Price snapshot failed.", error);
    return Response.json({ error: "prices-unavailable" }, { status: 502 });
  }
}
