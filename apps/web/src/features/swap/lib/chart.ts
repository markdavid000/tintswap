import type { ChartRangeKey } from "@/config/chart";
import type { AppToken } from "@/config/tokens";
import type { PricePoint } from "@/lib/price-history";

export const CHART_WIDTH = 1000;
export const CHART_HEIGHT = 300;
const PAD = 24;

export function chartToken(sell: AppToken | null, buy: AppToken | null): AppToken | null {
  return [sell, buy].find((token) => token && token.group !== "dollars") ?? sell ?? buy;
}

export interface ChartShape {
  line: string;
  area: string;
  xs: number[];
  ys: number[];
}

export function chartShape(points: readonly PricePoint[]): ChartShape {
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last) return { line: "", area: "", xs: [], ys: [] };
  const prices = points.map((point) => point.price);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const span = last.time - first.time;
  const xs = points.map((point) =>
    span === 0 ? CHART_WIDTH : ((point.time - first.time) / span) * CHART_WIDTH
  );
  const ys = points.map((point) =>
    high === low
      ? CHART_HEIGHT / 2
      : PAD + ((high - point.price) / (high - low)) * (CHART_HEIGHT - PAD * 2)
  );
  const line = xs
    .map((x, index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${ys[index]?.toFixed(1)}`)
    .join(" ");
  const area = `${line} L${CHART_WIDTH} ${CHART_HEIGHT} L0 ${CHART_HEIGHT} Z`;
  return { line, area, xs, ys };
}

export function nearestIndex(xs: readonly number[], x: number): number {
  let best = 0;
  xs.forEach((value, index) => {
    if (Math.abs(value - x) < Math.abs((xs[best] ?? 0) - x)) best = index;
  });
  return best;
}

export interface PriceChange {
  amount: number;
  percent: number;
  direction: "up" | "down";
}

export function priceChange(from: number, to: number): PriceChange {
  const amount = to - from;
  return {
    amount: Math.abs(amount),
    percent: from === 0 ? 0 : Math.abs(amount / from) * 100,
    direction: amount < 0 ? "down" : "up",
  };
}

export function formatChartPrice(value: number, symbol: string): string {
  const digits =
    value >= 1
      ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      : { maximumSignificantDigits: 4 };
  return `${symbol}${new Intl.NumberFormat("en-US", digits).format(value)}`;
}

export function formatPercent(value: number): string {
  return `${value.toFixed(2)}%`;
}

const TIME_FORMATS: Record<ChartRangeKey, Intl.DateTimeFormatOptions> = {
  "1H": { hour: "numeric", minute: "2-digit" },
  "1D": { hour: "numeric", minute: "2-digit" },
  "1W": { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" },
  "1M": { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" },
  "1Y": { month: "short", day: "numeric", year: "numeric" },
};

export function formatChartTime(seconds: number, range: ChartRangeKey): string {
  return new Intl.DateTimeFormat("en-US", TIME_FORMATS[range]).format(new Date(seconds * 1000));
}
