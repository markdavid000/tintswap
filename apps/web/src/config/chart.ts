export type ChartRangeKey = "1H" | "1D" | "1W" | "1M" | "1Y";

export interface ChartRange {
  key: ChartRangeKey;
  resolution: string;
  seconds: number;
  cacheSeconds: number;
}

export const CHART_RANGES: Readonly<Record<ChartRangeKey, ChartRange>> = {
  "1H": { key: "1H", resolution: "1", seconds: 3_600, cacheSeconds: 30 },
  "1D": { key: "1D", resolution: "5", seconds: 86_400, cacheSeconds: 120 },
  "1W": { key: "1W", resolution: "60", seconds: 604_800, cacheSeconds: 600 },
  "1M": { key: "1M", resolution: "240", seconds: 2_592_000, cacheSeconds: 1_800 },
  "1Y": { key: "1Y", resolution: "1D", seconds: 31_536_000, cacheSeconds: 21_600 },
};

export const CHART_RANGE_KEYS: readonly ChartRangeKey[] = ["1H", "1D", "1W", "1M", "1Y"];

function isChartRangeKey(key: string | null): key is ChartRangeKey {
  return CHART_RANGE_KEYS.some((range) => range === key);
}

export const DEFAULT_CHART_RANGE: ChartRangeKey = "1D";
export const CHART_OPEN_KEY = "tintswap-chart";

export type ChartVisibility = "open" | "closed";

export function findChartRange(key: string | null): ChartRange | null {
  return isChartRangeKey(key) ? CHART_RANGES[key] : null;
}

export function isChartVisibility(value: string | null): value is ChartVisibility {
  return value === "open" || value === "closed";
}
