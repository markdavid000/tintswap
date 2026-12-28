export const BRAND_INK = "#131313";
export const BRAND_PAPER = "#ffffff";

function brandCoinSvg(ink: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><filter id="f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.2"/></filter><circle fill="${ink}" cx="30" cy="24" r="13" opacity="0.5" filter="url(#f)"/><circle fill="${ink}" cx="19" cy="24" r="13"/></svg>`;
}

export function brandCoinDataUri(ink: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(brandCoinSvg(ink)).toString("base64")}`;
}
