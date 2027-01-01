"use client";

import { cn } from "cn";
import type { ReactNode } from "react";
import { AddressAvatar } from "@/components/shared/address-avatar";
import { InfoNote } from "@/components/shared/info-note";
import { TokenIcon } from "@/components/shared/token-icon";
import { Button, ButtonLink } from "@/components/ui/button";
import {
  CheckCircleIcon,
  CopyIcon,
  DangerCircleIcon,
  EyeClosedIcon,
  RefreshCircleIcon,
} from "@/components/ui/icons";
import { shortAddress } from "@/lib/address";
import { formatAmount, formatCompact } from "@/lib/amount";
import { proofsCopy } from "../copy";
import { useProofShare } from "../hooks/use-proof-share";
import { type ProofView, formatWhen, proofPath } from "../lib/proof";

const copy = proofsCopy.share;

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-[24px] bg-surface px-6 py-12 text-center text-muted-foreground shadow-card">
      {children}
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3.5">
      <dt className="text-base text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center gap-2 text-base font-semibold">{children}</dd>
    </div>
  );
}

const LOOK = {
  waiting: { box: "bg-surface-2 text-muted-foreground", Icon: RefreshCircleIcon },
  yes: { box: "bg-success-soft text-success", Icon: CheckCircleIcon },
  no: { box: "bg-danger-soft text-danger", Icon: DangerCircleIcon },
} as const;

function Answer({ proof }: { proof: ProofView }) {
  const amount = formatCompact(proof.threshold, proof.token.decimals);
  const { box, Icon } = LOOK[proof.verdict];
  let headline: string = copy.waiting;
  if (proof.verdict === "yes") headline = copy.yes(amount, proof.token.symbol);
  if (proof.verdict === "no") headline = copy.no(amount, proof.token.symbol);
  return (
    <div
      className={cn("flex flex-col items-center gap-3 rounded-[20px] px-5 py-8 text-center", box)}
    >
      <Icon className={cn("size-12", proof.verdict === "waiting" && "motion-safe:animate-spin")} />
      <p className="text-2xl font-semibold text-balance">{headline}</p>
      <p className="text-[15px] sm:text-base">
        {proof.checkedAt === null ? copy.waitingHelp : copy.checkedAt(formatWhen(proof.checkedAt))}
      </p>
    </div>
  );
}

export function ProofSharePage({ id }: { id: string }) {
  const { state, links } = useProofShare(id);

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold text-foreground">{copy.title}</h1>
        <p className="text-base text-muted-foreground">{copy.intro}</p>
      </header>

      {state.status === "unavailable" && (
        <Notice>
          <p className="text-lg font-semibold text-foreground">{proofsCopy.comingSoon}</p>
        </Notice>
      )}
      {(state.status === "invalid" || state.status === "missing" || state.status === "none") && (
        <Notice>
          <p className="text-lg font-semibold text-foreground">{copy.missing}</p>
          <ButtonLink href="/proofs">{copy.makeYourOwn}</ButtonLink>
        </Notice>
      )}
      {state.status === "loading" && (
        <div
          role="status"
          aria-label={copy.loading}
          className="h-[320px] animate-pulse rounded-[24px] bg-surface shadow-card"
        />
      )}
      {state.status === "failed" && (
        <Notice>
          <p>{copy.failed}</p>
          <Button variant="outline" onClick={state.retry}>
            {proofsCopy.retry}
          </Button>
        </Notice>
      )}
      {state.status === "ready" && (
        <section
          aria-label={copy.title}
          className="flex flex-col gap-3 rounded-[24px] bg-surface p-3 shadow-card"
        >
          <div aria-live="polite">
            <Answer proof={state.proof} />
          </div>
          <dl className="flex flex-col divide-y divide-border rounded-[20px] border border-border">
            <Fact label={copy.holder}>
              <AddressAvatar address={state.proof.holder} className="size-6 shrink-0" />
              <span className="font-mono">{shortAddress(state.proof.holder)}</span>
            </Fact>
            <Fact label={copy.token}>
              <TokenIcon token={state.proof.token} size={24} />
              {state.proof.token.symbol}
            </Fact>
            <Fact label={copy.asked}>
              {formatAmount(state.proof.threshold, state.proof.token.decimals)}
            </Fact>
            <Fact label={copy.created}>{formatWhen(state.proof.createdAt)}</Fact>
          </dl>
          <InfoNote
            className="px-2 py-1"
            icon={<EyeClosedIcon className="icon-tinted size-[18px]" />}
          >
            {copy.trust}
          </InfoNote>
          <Button size="main" onClick={() => links.copy(proofPath(state.proof.id))}>
            {links.copied ? (
              <CheckCircleIcon className="size-5" />
            ) : (
              <CopyIcon className="size-5" />
            )}
            {links.copied ? proofsCopy.copied : proofsCopy.copyLink}
          </Button>
        </section>
      )}
    </div>
  );
}
