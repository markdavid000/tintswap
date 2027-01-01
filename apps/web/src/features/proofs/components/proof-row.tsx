import Link from "next/link";
import { TokenIcon } from "@/components/shared/token-icon";
import { Button } from "@/components/ui/button";
import { ArrowRightUpIcon, CheckCircleIcon, CopyIcon } from "@/components/ui/icons";
import { formatAmount, formatCompact } from "@/lib/amount";
import { proofsCopy } from "../copy";
import { type ProofView, formatWhen, proofPath } from "../lib/proof";
import { ProofVerdict } from "./proof-verdict";

interface ProofRowProps {
  proof: ProofView;
  copied: boolean;
  onCopy: (path: string) => void;
}

export function ProofRow({ proof, copied, onCopy }: ProofRowProps) {
  const path = proofPath(proof.id);
  const claim = proofsCopy.claim(
    formatAmount(proof.threshold, proof.token.decimals),
    proof.token.symbol
  );
  const shortClaim = proofsCopy.claim(
    formatCompact(proof.threshold, proof.token.decimals),
    proof.token.symbol
  );
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-[16px] px-3 py-3 hover:bg-surface-2">
      <TokenIcon token={proof.token} size={36} />
      <span className="min-w-0 flex-1">
        <span title={claim} className="block truncate text-base font-semibold">
          {shortClaim}
        </span>
        <span className="block text-sm text-muted-foreground">
          {proof.checkedAt === null
            ? proofsCopy.createdOn(formatWhen(proof.createdAt))
            : proofsCopy.checkedOn(formatWhen(proof.checkedAt))}
        </span>
      </span>
      <span aria-live="polite">
        <ProofVerdict verdict={proof.verdict} />
      </span>
      <span className="flex items-center gap-1.5">
        <Button
          size="chip"
          variant="outline"
          onClick={() => onCopy(path)}
          aria-label={`${proofsCopy.copyLink}: ${claim}`}
        >
          {copied ? (
            <CheckCircleIcon className="size-3.5 text-success" />
          ) : (
            <CopyIcon className="size-3.5" />
          )}
          {copied ? proofsCopy.copied : proofsCopy.copyLink}
        </Button>
        <Link
          href={path}
          aria-label={`${proofsCopy.open}: ${claim}`}
          className="inline-flex h-7 items-center gap-1 rounded-full px-3 text-sm font-semibold text-muted-foreground transition-colors outline-none hover:bg-surface-3 hover:text-foreground focus-visible:ring-4 focus-visible:ring-accent/25"
        >
          {proofsCopy.open}
          <ArrowRightUpIcon className="size-3.5" />
        </Link>
      </span>
    </li>
  );
}
