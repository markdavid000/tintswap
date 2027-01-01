"use client";

import type { ReactNode } from "react";
import type { Address } from "viem";
import { AddressAvatar } from "@/components/shared/address-avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ArrowRightUpIcon, CopyIcon } from "@/components/ui/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { explorerReceiptUrl } from "@/config/chain";
import type { LocalCurrency } from "@/config/currency";
import { shortAddress } from "@/lib/address";
import { formatAmount } from "@/lib/amount";
import type { LivePrices } from "@/lib/price-book";
import { activityCopy } from "../copy";
import type { ActivityLine } from "../hooks/use-activity-lines";
import { type Party, useActivityDetails } from "../hooks/use-activity-details";
import { fullDate } from "../lib/time";
import { ItemAmount } from "./item-amount";
import { ItemTokens } from "./item-icon";
import { ItemTypeIcon } from "./item-type";

const copy = activityCopy.details;

interface ActivityDetailsProps {
  line: ActivityLine | null;
  user: Address | null;
  prices: LivePrices | null;
  currency: LocalCurrency;
  onClose: () => void;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-4 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center justify-end gap-2 text-right font-semibold">
        {children}
      </dd>
    </div>
  );
}

function PartyRow({
  label,
  party,
  onCopy,
}: {
  label: string;
  party: Party;
  onCopy: (text: string) => void;
}) {
  if (party === null) return null;
  return (
    <Row label={label}>
      {party.status === "pending" ? (
        <span aria-busy className="h-4 w-24 animate-pulse rounded-full bg-surface-2" />
      ) : (
        <>
          <AddressAvatar address={party.address} className="size-6" />
          <span className="tabular-nums">{shortAddress(party.address)}</span>
          <Button
            size="icon"
            variant="ghost"
            className="size-7"
            aria-label={copy.copyAddress(label)}
            onClick={() => onCopy(party.address)}
          >
            <CopyIcon className="size-4" />
          </Button>
        </>
      )}
    </Row>
  );
}

export function ActivityDetails({ line, user, prices, currency, onClose }: ActivityDetailsProps) {
  const details = useActivityDetails({ item: line?.item ?? null, user, prices, currency });
  return (
    <Dialog open={line !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {line && (
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <ItemTypeIcon icon={line.view.icon} />
                <div className="flex flex-col">
                  <DialogTitle className="text-lg font-semibold">{line.view.title}</DialogTitle>
                  <DialogDescription className="text-sm text-muted-foreground">
                    {fullDate(line.item.time)}
                  </DialogDescription>
                </div>
              </div>
              <Popover>
                <PopoverTrigger asChild>
                  <Button size="icon" variant="ghost" aria-label={copy.more}>
                    <span aria-hidden className="text-xl leading-none">
                      {copy.moreGlyph}
                    </span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-56 p-1.5">
                  <button
                    type="button"
                    onClick={() => details.copyText(line.item.hash)}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-[14px] px-3 py-2.5 text-left text-sm font-semibold outline-none hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-accent/25"
                  >
                    <CopyIcon className="size-4" />
                    {copy.copyReceiptId}
                  </button>
                </PopoverContent>
              </Popover>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-[20px] bg-surface-2 p-4">
              <ItemAmount amount={line.view.amount} value={line.value} size="lg" />
              <ItemTokens view={line.view} size={32} />
            </div>

            <dl className="flex flex-col">
              <Row label={copy.network}>{copy.networkName}</Row>
              <PartyRow label={copy.from} party={details.parties.from} onCopy={details.copyText} />
              <PartyRow label={copy.to} party={details.parties.to} onCopy={details.copyText} />
              <Row label={copy.fee}>
                {details.fee.status === "loading" && (
                  <span
                    aria-busy
                    aria-label={copy.feeLoading}
                    className="h-4 w-24 animate-pulse rounded-full bg-surface-2"
                  />
                )}
                {details.fee.status === "failed" && (
                  <span role="alert" className="flex items-center gap-2 font-normal">
                    {copy.feeFailed}
                    <Button size="chip" variant="outline" onClick={details.fee.retry}>
                      {copy.retry}
                    </Button>
                  </span>
                )}
                {details.fee.status === "ready" && (
                  <span className="flex flex-col items-end tabular-nums">
                    {copy.feeAmount(
                      formatAmount(details.fee.fee, 18, 8),
                      activityCopy.amounts.testBnb
                    )}
                    {details.feeValue && (
                      <span className="text-xs font-normal text-muted-foreground">
                        {details.feeValue}
                      </span>
                    )}
                  </span>
                )}
              </Row>
              <Row label={copy.receipt}>
                <a
                  href={explorerReceiptUrl(line.item.hash)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full text-accent outline-none hover:underline focus-visible:ring-4 focus-visible:ring-accent/25"
                >
                  {copy.seeReceipt}
                  <ArrowRightUpIcon className="size-3.5" />
                </a>
              </Row>
              <Row label={copy.submitted}>{fullDate(line.item.time)}</Row>
            </dl>

            <Button variant="outline" size="main" onClick={onClose}>
              {copy.close}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
