export async function requestCheck(proofId: bigint): Promise<void> {
  const response = await fetch("/api/proofs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ proofId: proofId.toString() }),
  });
  if (!response.ok) throw new Error(`The proof checker answered ${response.status}.`);
}
