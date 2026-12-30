export type FeeDripReply =
  { kind: "sent" } | { kind: "refused"; errorName: string } | { kind: "unavailable" };

function errorNameOf(body: unknown): string | null {
  if (typeof body !== "object" || body === null || !("errorName" in body)) return null;
  return typeof body.errorName === "string" ? body.errorName : null;
}

export async function requestFeeDrip(address: `0x${string}`): Promise<FeeDripReply> {
  const response = await fetch("/api/fee-drip", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address }),
  });
  if (response.ok) return { kind: "sent" };
  if (response.status === 409) {
    const errorName = errorNameOf(await response.json());
    if (errorName) return { kind: "refused", errorName };
  }
  return { kind: "unavailable" };
}
