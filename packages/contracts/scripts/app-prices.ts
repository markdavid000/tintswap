type Hex = `0x${string}`;

export function readUpdates(body: unknown): Hex[] {
  if (typeof body !== "object" || body === null || !("updates" in body)) {
    throw new Error("The price service sent no updates.");
  }
  const updates = body.updates;
  if (!Array.isArray(updates) || updates.length === 0) {
    throw new Error("The price service sent no updates.");
  }
  return updates.map((item) => {
    if (typeof item !== "string" || !/^0x[0-9a-f]+$/i.test(item)) {
      throw new Error("The price service sent an unreadable update.");
    }
    return item as Hex;
  });
}

type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

export function appPriceFetcher(appUrl: string, fetcher: Fetcher = fetch) {
  const base = appUrl.replace(/\/+$/, "");
  return async (feeds: readonly number[]): Promise<Hex[]> => {
    const response = await fetcher(`${base}/api/prices?ids=${feeds.join(",")}`, {
      headers: { accept: "application/json" },
    });
    if (!response.ok) throw new Error(`The price service answered ${response.status}.`);
    return readUpdates(await response.json());
  };
}
