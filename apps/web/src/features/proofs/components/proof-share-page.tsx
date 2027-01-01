"use client";

import type { ReactNode } from "react";
import { AddressAvatar } from "@/components/shared/address-avatar";
import { TokenIcon } from "@/components/shared/token-icon";
import { Button, ButtonLink } from "@/components/ui/button";
import { CheckCircleIcon, CopyIcon } from "@/components/ui/icons";
import { shortAddress } from "@/lib/address";
import { formatAmount } from "@/lib/amount";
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
    <div className="flex items-center justify-between gap-4 rounded-[16px] bg-surface-2 px-4 py-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center gap-2 font-semibold">{children}</dd>
    </div>
  );
}

function Answer({ proof }: { proof: ProofView }) {
  const amount = formatAmount(proof.threshold, proof.token.decimals);
  if (proof.verdict === "waiting") {
    return (
      <div className="flex flex-col gap-1 rounded-[20px] bg-surface-2 px-5 py-5">
        <p className="text-2xl font-semibold text-muted-foreground">{copy.waiting}</p>
        <p className="text-sm text-muted-foreground">{copy.waitingHelp}</p>
      </div>
    );
  }
  return (
    <div
      className={
        proof.verdict === "yes"
          ? "flex flex-col gap-1 rounded-[20px] bg-success-soft px-5 py-5 text-success"
          : "flex flex-col gap-1 rounded-[20px] bg-danger-soft px-5 py-5 text-danger"
      }
    >
      <p className="text-2xl font-semibold">
        {proof.verdict === "yes" ? copy.yes(amount, proof.token.symbol) : copy.no}
      </p>
      {proof.checkedAt !== null && (
        <p className="text-sm">{copy.checkedAt(formatWhen(proof.checkedAt))}</p>
      )}
    </div>
  );
}

export function ProofSharePage({ id }: { id: string }) {
  const { state, links } = useProofShare(id);

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold text-foreground">{copy.title}</h1>
        <p className="text-muted-foreground">{copy.intro}</p>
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
          <dl className="flex flex-col gap-2">
            <Fact label={copy.holder}>
              <AddressAvatar address={state.proof.holder} className="size-6 shrink-0" />
              <span className="font-mono">{shortAddress(state.proof.holder)}</span>
            </Fact>
            <Fact label={copy.token}>
              <TokenIcon token={state.proof.token} size={22} />
              {state.proof.token.symbol}
            </Fact>
            <Fact label={copy.asked}>
              {formatAmount(state.proof.threshold, state.proof.token.decimals)}
            </Fact>
            <Fact label={copy.created}>{formatWhen(state.proof.createdAt)}</Fact>
          </dl>
          <Button
            size="main"
            variant="outline"
            onClick={() => links.copy(proofPath(state.proof.id))}
          >
            {links.copied ? (
              <CheckCircleIcon className="size-4 text-success" />
            ) : (
              <CopyIcon className="size-4" />
            )}
            {links.copied ? proofsCopy.copied : proofsCopy.copyLink}
          </Button>
        </section>
      )}
    </div>
  );
}
