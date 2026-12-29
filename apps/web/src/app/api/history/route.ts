import { findChartRange } from "@/config/chart";
import { findToken } from "@/config/tokens";
import { fetchHistory } from "@/lib/pyth-history.server";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const symbol = findToken(params.get("token"))?.chartSymbol;
  const range = findChartRange(params.get("range"));
  if (!symbol || !range) return Response.json({ error: "unknown-chart" }, { status: 400 });
  try {
    const points = await fetchHistory(symbol, range, Math.floor(Date.now() / 1000));
    return Response.json(
      { points },
      { headers: { "Cache-Control": `public, max-age=${range.cacheSeconds}` } }
    );
  } catch (error) {
    console.error("Price history failed.", error);
    return Response.json({ error: "history-unavailable" }, { status: 502 });
  }
}
