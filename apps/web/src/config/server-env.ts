export const HERMES_URL = "https://hermes.pyth.network";
export const PYTH_HISTORY_URL = "https://pyth.dourolabs.app/v1/fixed_rate@200ms/history";

export function pythApiKey(): string {
  const key = process.env.PYTH_API_KEY;
  if (!key) throw new Error("PYTH_API_KEY is not set.");
  return key;
}
