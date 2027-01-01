import { cn } from "cn";
import Image from "next/image";
import { ArrowRightUpIcon } from "@/components/ui/icons";
import { explorerReceiptUrl } from "@/config/chain";
import type { Activity } from "@/lib/activity";
import { shortAddress } from "@/lib/address";
import { formatAmount } from "@/lib/amount";
import { sharedCopy } from "./copy";
import { TokenIcon } from "./token-icon";

const copy = sharedCopy.activity;

export function timeAgo(seconds: number, now: number) {
  const elapsed = Math.max(0, now - seconds);
  if (elapsed < 60) return copy.justNow;
  const format = new Intl.RelativeTimeFormat(undefined, { numeric: "auto", style: "short" });
  if (elapsed < 3600) return format.format(-Math.floor(elapsed / 60), "minute");
  if (elapsed < 86_400) return format.format(-Math.floor(elapsed / 3600), "hour");
  return format.format(-Math.floor(elapsed / 86_400), "day");
}

export function activityTitle(entry: Activity) {
  switch (entry.kind) {
    case "swap":
      return copy.swap(entry.tokens[0].symbol, entry.tokens[1].symbol);
    case "bnb":
      return copy.bnb;
    case "shield":
      return copy.shield(entry.tokens[0].symbol);
    case "unshield":
      return copy.unshield(entry.tokens[0].symbol);
    case "send":
      return copy.send(entry.tokens[0].symbol);
    case "proof":
      return copy.proof(entry.tokens[0].symbol);
    case "claim":
      return entry.hidden ? copy.hiddenClaim : copy.claim;
    case "limit":
      return copy.limit[entry.step](entry.tokens[0].symbol, entry.tokens[1].symbol);
    case "plan":
      return copy.plan[entry.step](entry.tokens[0].symbol, entry.tokens[1].symbol);
  }
}

function activityDetail(entry: Activity) {
  switch (entry.kind) {
    case "swap":
    case "limit":
    case "plan":
      return copy.swapDetail;
    case "bnb":
      return `${formatAmount(entry.amount, 18)} tBNB`;
    case "shield":
    case "unshield":
      return `${formatAmount(entry.amount, entry.tokens[0].decimals)} ${entry.tokens[0].symbol}`;
    case "send":
      return copy.sendDetail(
        formatAmount(entry.amount, entry.tokens[0].decimals),
        entry.tokens[0].symbol,
        shortAddress(entry.to)
      );
    case "proof":
      return copy.proofDetail(
        formatAmount(entry.threshold, entry.tokens[0].decimals),
        entry.tokens[0].symbol
      );
    case "claim":
      return [
        entry.tokens
          .slice(0, 3)
          .map((token) => token.symbol)
          .join(", "),
        entry.tokens.length > 3 ? copy.more(entry.tokens.length - 3) : null,
      ]
        .filter(Boolean)
        .join(" ");
  }
}

const SIZES = {
  sm: { box: "h-7 w-9", one: 28, two: 22, title: "text-[15px]", detail: "text-sm" },
  md: { box: "h-9 w-11", one: 36, two: 28, title: "text-base", detail: "text-sm" },
} as const;

interface ActivityRowProps {
  entry: Activity;
  now: number;
  size?: keyof typeof SIZES;
  detail?: string;
}

export function ActivityRow({ entry, now, size = "sm", detail }: ActivityRowProps) {
  const shown = entry.kind === "bnb" ? [] : entry.tokens.slice(0, 2);
  const title = activityTitle(entry);
  const shownDetail = detail ?? activityDetail(entry);
  const look = SIZES[size];
  return (
    <li>
      <a
        href={explorerReceiptUrl(entry.hash)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${title}, ${shownDetail}. ${copy.view}`}
        className="group/row flex items-center gap-3 rounded-[16px] px-2 py-2.5 transition-colors outline-none hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-accent/25"
      >
        <span className={cn("relative flex shrink-0 items-center", look.box)}>
          {shown.length === 0 ? (
            <Image
              unoptimized
              src="/tokens/bnb.svg"
              alt=""
              width={look.one}
              height={look.one}
              className="rounded-full"
            />
          ) : (
            shown.map((token, index) => (
              <TokenIcon
                key={token.key}
                token={token}
                size={shown.length === 1 ? look.one : look.two}
                className={cn(index === 1 && "absolute right-0 bottom-0 ring-2 ring-surface")}
              />
            ))
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn("block truncate font-semibold", look.title)}>{title}</span>
          <span className={cn("block truncate text-muted-foreground", look.detail)}>
            {shownDetail}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground">
          {timeAgo(entry.time, now)}
          <ArrowRightUpIcon className="size-3.5 transition-transform group-hover/row:translate-x-0.5 group-hover/row:-translate-y-0.5" />
        </span>
      </a>
    </li>
  );
}
