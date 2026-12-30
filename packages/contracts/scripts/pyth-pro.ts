import { KEEPER } from "../config/keeper.js";

type Hex = `0x${string}`;

export function readProUpdate(body: unknown): Hex {
  if (typeof body === "object" && body !== null && "evm" in body) {
    const evm = body.evm;
    if (typeof evm === "object" && evm !== null && "data" in evm && typeof evm.data === "string") {
      const hex = evm.data.replace(/^0x/, "");
      if (/^[0-9a-f]+$/i.test(hex)) return `0x${hex}`;
    }
  }
  throw new Error("The price service sent no update.");
}

export function proUpdateFetcher(apiKey: string) {
  return async (feeds: readonly number[]): Promise<Hex> => {
    const response = await fetch(KEEPER.pythProUrl, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        priceFeedIds: feeds,
        properties: ["price", "exponent", "confidence"],
        formats: ["evm"],
        channel: KEEPER.pythChannel,
        jsonBinaryEncoding: "hex",
      }),
    });
    if (!response.ok) throw new Error(`The price update service answered ${response.status}.`);
    return readProUpdate(await response.json());
  };
}
