import { cn } from "cn";
import { InfoNote } from "@/components/shared/info-note";
import { TokenIcon } from "@/components/shared/token-icon";
import { Button, ButtonLink } from "@/components/ui/button";
import { EyeClosedIcon } from "@/components/ui/icons";
import { sharedCopy } from "@/components/shared/copy";
import type { BalanceCodes } from "@/hooks/use-balance-codes";
import type { HiddenBalances } from "@/hooks/use-hidden-balances";
import { shortAddress } from "@/lib/address";
import { formatAmount, formatCompact } from "@/lib/amount";
import type { AppToken } from "@/config/tokens";
import { privacyCopy } from "../copy";

const copy = privacyCopy.balances;
const card = "rounded-[24px] bg-surface p-2 shadow-card";
const pulse = "animate-pulse rounded-full bg-surface-3 motion-reduce:animate-none";
const grid =
  "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-4 px-4 sm:grid-cols-[150px_minmax(0,1fr)_minmax(0,1fr)]";

function YouSee({ token, hidden }: { token: AppToken; hidden: HiddenBalances }) {
  if (hidden.status === "revealed") {
    const amount = hidden.amounts.get(token.key) ?? 0n;
    return (
      <span
        title={`${formatAmount(amount, token.decimals)} ${token.symbol}`}
        className="text-base font-semibold tabular-nums"
      >
        {formatCompact(amount, token.decimals)}
        <span className="ml-1 font-normal text-muted-foreground">{token.symbol}</span>
      </span>
    );
  }
  if (hidden.status === "sealed") {
    return (
      <Button size="chip" variant="soft" disabled={hidden.revealing} onClick={hidden.reveal}>
        {hidden.revealing ? copy.revealing : copy.reveal}
      </Button>
    );
  }
  if (hidden.status === "failed") {
    return (
      <Button size="chip" variant="outline" onClick={hidden.retry}>
        {copy.retry}
      </Button>
    );
  }
  return <span aria-label={sharedCopy.hiddenAmount} className={cn(pulse, "block h-4 w-20")} />;
}

interface BalanceCompareProps {
  codes: BalanceCodes;
  hidden: HiddenBalances;
}

export function BalanceCompare({ codes, hidden }: BalanceCompareProps) {
  if (codes.status === "none") return null;
  if (codes.status === "loading") {
    return (
      <div aria-busy className={cn(card, "space-y-1 p-3")}>
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="h-14 animate-pulse rounded-[16px] bg-surface-2 motion-reduce:animate-none"
          />
        ))}
      </div>
    );
  }
  if (codes.status === "failed") {
    return (
      <div
        role="alert"
        className={cn(
          card,
          "flex items-center justify-between gap-3 px-5 py-5 text-base text-muted-foreground"
        )}
      >
        {copy.failed}
        <Button size="chip" variant="outline" onClick={codes.retry}>
          {copy.retry}
        </Button>
      </div>
    );
  }
  if (codes.held.length === 0) {
    return (
      <div
        className={cn(
          card,
          "flex flex-col items-center gap-4 px-6 py-10 text-center text-base text-muted-foreground"
        )}
      >
        <p>{copy.empty}</p>
        <ButtonLink href="/faucet">{sharedCopy.getTokens}</ButtonLink>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div className={card}>
        <div className={cn(grid, "pt-3 pb-2 text-sm font-semibold text-muted-foreground")}>
          <span className="hidden sm:block">{copy.token}</span>
          <span>{copy.you}</span>
          <span>{copy.everyone}</span>
        </div>
        <ul className="flex flex-col gap-1">
          {codes.held.map(({ token, code }) => (
            <li
              key={token.key}
              className={cn(grid, "items-center gap-y-2 rounded-[16px] py-3 hover:bg-surface-2")}
            >
              <span className="col-span-2 flex items-center gap-2.5 font-semibold sm:col-span-1">
                <TokenIcon token={token} size={28} />
                {token.symbol}
              </span>
              <span className="min-w-0">
                <YouSee token={token} hidden={hidden} />
              </span>
              <span
                title={copy.note}
                aria-label={copy.codeLabel(token.symbol)}
                className="inline-flex w-fit max-w-full items-center gap-1.5 rounded-full bg-hidden-soft px-3 py-1.5 font-mono text-sm text-muted-foreground"
              >
                <EyeClosedIcon className="icon-tinted size-4 shrink-0" />
                <span aria-hidden className="truncate">
                  {shortAddress(code)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <InfoNote className="px-2" icon={<EyeClosedIcon className="icon-tinted size-[18px]" />}>
        {copy.note}
      </InfoNote>
    </div>
  );
}
