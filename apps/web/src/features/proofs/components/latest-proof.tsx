import { TokenIcon } from "@/components/shared/token-icon";
import { Button, ButtonLink } from "@/components/ui/button";
import { ArrowRightUpIcon, CheckCircleIcon, CopyIcon } from "@/components/ui/icons";
import { formatAmount, formatCompact } from "@/lib/amount";
import { proofsCopy } from "../copy";
import { type ProofView, proofPath } from "../lib/proof";
import { ProofVerdict } from "./proof-verdict";

const STATUS = {
  waiting: proofsCopy.latestWaiting,
  yes: proofsCopy.latestYes,
  no: proofsCopy.latestNo,
} as const;

interface LatestProofProps {
  proof: ProofView;
  copied: boolean;
  onCopy: (path: string) => void;
  onAnother: () => void;
}

export function LatestProof({ proof, copied, onCopy, onAnother }: LatestProofProps) {
  const path = proofPath(proof.id);
  const full = formatAmount(proof.threshold, proof.token.decimals);
  return (
    <section
      aria-label={proofsCopy.latestTitle}
      className="flex flex-col gap-2 rounded-[24px] bg-surface p-2 shadow-card"
    >
      <div className="flex flex-col gap-4 rounded-[20px] bg-surface-2 p-5">
        <div className="flex items-center gap-3">
          <TokenIcon token={proof.token} size={40} />
          <p
            title={proofsCopy.claim(full, proof.token.symbol)}
            className="min-w-0 flex-1 truncate text-xl font-semibold"
          >
            {proofsCopy.claim(
              formatCompact(proof.threshold, proof.token.decimals),
              proof.token.symbol
            )}
          </p>
          <ProofVerdict verdict={proof.verdict} />
        </div>
        <p aria-live="polite" className="text-[15px] text-muted-foreground sm:text-base">
          {STATUS[proof.verdict]}
        </p>
      </div>
      <Button size="main" onClick={() => onCopy(path)}>
        {copied ? <CheckCircleIcon className="size-5" /> : <CopyIcon className="size-5" />}
        {copied ? proofsCopy.copied : proofsCopy.copyLink}
      </Button>
      <div className="grid grid-cols-2 gap-2">
        <ButtonLink href={path} variant="outline" className="h-11">
          {proofsCopy.open}
          <ArrowRightUpIcon className="size-4" />
        </ButtonLink>
        <Button variant="ghost" className="h-11" onClick={onAnother}>
          {proofsCopy.another}
        </Button>
      </div>
    </section>
  );
}
