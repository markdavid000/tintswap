export const HERMES_URL = "https://hermes.pyth.network";

export function pythApiKey(): string {
  const key = process.env.PYTH_API_KEY;
  if (!key) throw new Error("PYTH_API_KEY is not set.");
  return key;
}
