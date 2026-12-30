import { Button } from "@/components/ui/button";
import { proofsCopy } from "../copy";
import type { MyProofs as MyProofsState } from "../hooks/use-my-proofs";
import { proofPath } from "../lib/proof";
import { ProofRow } from "./proof-row";

interface MyProofsProps {
  mine: MyProofsState;
  copied: string | null;
  onCopy: (path: string) => void;
}

const panel =
  "rounded-[24px] bg-surface px-5 py-6 text-center text-sm text-muted-foreground shadow-card";

export function MyProofs({ mine, copied, onCopy }: MyProofsProps) {
  return (
    <section aria-label={proofsCopy.mineTitle} className="flex flex-col gap-3">
      <h2 className="px-2 text-xl font-semibold">{proofsCopy.mineTitle}</h2>
      {(mine.status === "none" || (mine.status === "ready" && mine.proofs.length === 0)) && (
        <p className={panel}>{proofsCopy.mineEmpty}</p>
      )}
      {mine.status === "loading" && (
        <div
          role="status"
          aria-label={proofsCopy.mineTitle}
          className="h-[68px] animate-pulse rounded-[24px] bg-surface shadow-card"
        />
      )}
      {mine.status === "failed" && (
        <div className={panel}>
          <p>{proofsCopy.mineFailed}</p>
          <Button size="chip" variant="outline" className="mt-3" onClick={mine.retry}>
            {proofsCopy.retry}
          </Button>
        </div>
      )}
      {mine.status === "ready" && mine.proofs.length > 0 && (
        <ul className="rounded-[24px] bg-surface p-2 shadow-card">
          {mine.proofs.map((proof) => (
            <ProofRow
              key={proof.id.toString()}
              proof={proof}
              copied={copied === proofPath(proof.id)}
              onCopy={onCopy}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
