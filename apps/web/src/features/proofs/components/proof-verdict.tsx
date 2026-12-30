import { cn } from "cn";
import { CheckCircleIcon, DangerCircleIcon, RefreshCircleIcon } from "@/components/ui/icons";
import { proofsCopy } from "../copy";
import type { ProofVerdict as Verdict } from "../lib/proof";

const LOOK: Record<Verdict, string> = {
  waiting: "bg-surface-2 text-muted-foreground",
  yes: "bg-success-soft text-success",
  no: "bg-danger-soft text-danger",
};

export function ProofVerdict({ verdict }: { verdict: Verdict }) {
  const Icon =
    verdict === "yes" ? CheckCircleIcon : verdict === "no" ? DangerCircleIcon : RefreshCircleIcon;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
        LOOK[verdict]
      )}
    >
      <Icon className={cn("size-3.5", verdict === "waiting" && "motion-safe:animate-spin")} />
      {proofsCopy.verdict[verdict]}
    </span>
  );
}
