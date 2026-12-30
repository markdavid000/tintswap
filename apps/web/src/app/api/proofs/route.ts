import { type ProofCheck, checkProofs, waitingProofIds } from "@/lib/proofs.server";
import { clientKey, createRateLimit } from "@/lib/rate-limit.server";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const PROOF_ID = /^[1-9]\d{0,19}$/;
const MAX_IDS = 50;
const allow = createRateLimit(20, 60_000);

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

function idsFrom(text: string): bigint[] | null {
  const body = parse(text);
  if (typeof body !== "object" || body === null) return null;
  let raw: unknown[];
  if ("proofId" in body) raw = [body.proofId];
  else if ("proofIds" in body && Array.isArray(body.proofIds)) raw = body.proofIds;
  else return null;
  if (raw.length === 0 || raw.length > MAX_IDS) return null;
  const ids = raw.filter(
    (value): value is string => typeof value === "string" && PROOF_ID.test(value)
  );
  if (ids.length !== raw.length) return null;
  return [...new Set(ids)].map((id) => BigInt(id));
}

function toJson(check: ProofCheck) {
  const proofId = check.proofId.toString();
  return check.status === "checked"
    ? { proofId, status: check.status, result: check.result, hash: check.hash }
    : { proofId, status: check.status };
}

async function respond(read: () => Promise<ProofCheck[] | null>) {
  try {
    const results = await read();
    if (!results) return Response.json({ error: "unavailable" }, { status: 503 });
    return Response.json({ results: results.map(toJson) });
  } catch (error) {
    console.error("Checking proofs failed.", error);
    return Response.json({ error: "check-failed" }, { status: 502 });
  }
}

export async function POST(request: Request) {
  if (!allow(clientKey(request))) {
    return Response.json({ error: "too-many-requests" }, { status: 429 });
  }
  const ids = idsFrom(await request.text());
  if (!ids) return Response.json({ error: "bad-proof-id" }, { status: 400 });
  return respond(() => checkProofs(ids));
}

export async function GET(request: Request) {
  if (!allow(clientKey(request))) {
    return Response.json({ error: "too-many-requests" }, { status: 429 });
  }
  return respond(async () => {
    const ids = await waitingProofIds();
    return ids ? checkProofs(ids) : null;
  });
}
