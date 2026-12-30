import { Button } from "@/components/ui/button";
import { InfoCircleIcon } from "@/components/ui/icons";
import { OFFICIAL_FAUCET_URL } from "@/config/chain";
import { formatAmount } from "@/lib/amount";
import { faucetCopy } from "../copy";
import type { FeeTopUp } from "../lib/faucet";

interface FeePanelProps {
  fee: Exclude<FeeTopUp, "hidden">;
  amount: bigint | null;
  working: boolean;
  onTopUp: () => void;
}

export function FeePanel({ fee, amount, working, onTopUp }: FeePanelProps) {
  const shown = amount === null ? "" : formatAmount(amount, 18);
  const title =
    fee === "offer"
      ? faucetCopy.fee.offerTitle
      : fee === "needs-bnb"
        ? faucetCopy.fee.needsTitle
        : faucetCopy.fee.unavailableTitle;
  const body =
    fee === "offer"
      ? faucetCopy.fee.offerBody(shown)
      : fee === "needs-bnb"
        ? faucetCopy.fee.needsBody
        : faucetCopy.fee.unavailableBody;
  return (
    <div role="status" className="flex gap-3 rounded-[20px] bg-surface-2 p-4 shadow-tile">
      <InfoCircleIcon className="icon-tinted mt-0.5 size-5 shrink-0" />
      <div className="flex flex-1 flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-1">
          <p className="font-semibold text-foreground">{title}</p>
          <p className="text-sm text-muted-foreground">{body}</p>
        </div>
        {fee === "offer" ? (
          <Button
            variant="primary"
            size="pill"
            className="self-start"
            disabled={working}
            onClick={onTopUp}
          >
            {working ? faucetCopy.fee.sending : faucetCopy.fee.offerButton(shown)}
          </Button>
        ) : (
          <a
            href={OFFICIAL_FAUCET_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center self-start rounded-full bg-accent px-4 font-semibold text-accent-foreground hover:bg-accent-hover"
          >
            {faucetCopy.fee.official}
          </a>
        )}
      </div>
    </div>
  );
}
