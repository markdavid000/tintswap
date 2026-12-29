export interface PricePoint {
  time: number;
  price: number;
}

function isPoint(value: unknown): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((item) => typeof item === "number" && Number.isFinite(item)) &&
    value[1] > 0
  );
}

export function readPoints(body: unknown): PricePoint[] | null {
  if (typeof body !== "object" || body === null || !("points" in body)) return null;
  const points = body.points;
  if (!Array.isArray(points)) return null;
  return points.filter(isPoint).map(([time, price]) => ({ time, price }));
}
