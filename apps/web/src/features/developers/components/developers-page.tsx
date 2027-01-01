"use client";

import { POOL_FEE_BPS, PYTH_MAX_AGE, bscTestnetDeployment } from "@tintswap/contracts";
import { cn } from "cn";
import type { ReactNode } from "react";
import type { Address } from "viem";
import { TokenIcon } from "@/components/shared/token-icon";
import { Button } from "@/components/ui/button";
import { ArrowRightUpIcon, CheckCircleIcon, CopyIcon } from "@/components/ui/icons";
import { siteConfig } from "@/config/site";
import { shortAddress } from "@/lib/address";
import { developersCopy as copy } from "../copy";
import { useCopy } from "../hooks/use-copy";
import {
  PYTH_DOCS_URL,
  type TokenEntry,
  contractEntries,
  explorerAddressUrl,
  snippetAddresses,
  tokenEntries,
} from "../lib/directory";

const card = "rounded-[24px] bg-surface p-5 shadow-card sm:p-6";
const external = { target: "_blank", rel: "noopener noreferrer" } as const;
const iconLink =
  "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:ring-4 focus-visible:ring-accent/25";

const CONTRACTS = contractEntries();
const TOKENS = tokenEntries("tintswap");
const OFFICIAL = tokenEntries("bnb-chain");
const ADDRESSES = snippetAddresses();
const SNIPPETS = (["balance", "swap", "faucet"] as const).map((key) => ({
  key,
  title: copy.snippets[key].title,
  body: copy.snippets[key].body,
  code: copy.snippets[key].code(ADDRESSES),
}));

type Copier = ReturnType<typeof useCopy>;

function Section({
  id,
  title,
  lead,
  children,
}: {
  id: string;
  title: string;
  lead?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-heading`} className="text-2xl font-semibold text-foreground">
          {title}
        </h2>
        {lead && <p className="text-muted-foreground">{lead}</p>}
      </div>
      {children}
    </section>
  );
}

function CopyButton({
  id,
  text,
  label,
  done,
  copier,
}: {
  id: string;
  text: string;
  label: string;
  done: string;
  copier: Copier;
}) {
  const copied = copier.copied === id;
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      onClick={() => void copier.copy(id, text, done)}
    >
      {copied ? (
        <CheckCircleIcon className="size-4 text-success" />
      ) : (
        <CopyIcon className="size-4" />
      )}
    </Button>
  );
}

function AddressActions({
  id,
  address,
  name,
  copier,
}: {
  id: string;
  address: Address;
  name: string;
  copier: Copier;
}) {
  return (
    <span className="inline-flex items-center">
      <CopyButton
        id={id}
        text={address}
        label={copy.copyAddress(name)}
        done={copy.copied}
        copier={copier}
      />
      <a
        href={explorerAddressUrl(address)}
        aria-label={copy.openExplorer(name)}
        className={iconLink}
        {...external}
      >
        <ArrowRightUpIcon className="size-4" />
      </a>
    </span>
  );
}

function Contracts({ copier }: { copier: Copier }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {CONTRACTS.map((contract) => (
        <li key={contract.key} className={cn(card, "flex flex-col gap-3")}>
          <div className="flex flex-col gap-1">
            <h3 className="text-lg font-semibold text-foreground">{contract.name}</h3>
            <p className="text-sm text-muted-foreground">{contract.description}</p>
          </div>
          <div className="mt-auto flex items-center justify-between gap-2 rounded-[16px] bg-surface-2 py-1 pr-1 pl-4">
            <code className="min-w-0 font-mono text-[13px] break-all text-foreground">
              {contract.address}
            </code>
            <AddressActions
              id={contract.key}
              address={contract.address}
              name={contract.name}
              copier={copier}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function AddressCell({
  id,
  address,
  name,
  copier,
}: {
  id: string;
  address: Address;
  name: string;
  copier: Copier;
}) {
  return (
    <span className="inline-flex items-center gap-1">
      <code className="font-mono text-[13px] text-foreground">{shortAddress(address)}</code>
      <AddressActions id={id} address={address} name={name} copier={copier} />
    </span>
  );
}

function Tokens({
  entries,
  caption,
  copier,
}: {
  entries: readonly TokenEntry[];
  caption: string;
  copier: Copier;
}) {
  return (
    <div className={cn(card, "overflow-x-auto p-2 sm:p-2")}>
      <table className="w-full min-w-[640px] border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="text-sm text-muted-foreground">
            <th scope="col" className="px-4 py-3 font-semibold">
              {copy.tokenColumns.token}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {copy.tokenColumns.visible}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {copy.tokenColumns.hidden}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {copy.tokenColumns.price}
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.token.key} className="border-t border-border">
              <th scope="row" className="px-4 py-2.5">
                <span className="flex items-center gap-3">
                  <TokenIcon token={entry.token} size={24} />
                  <span className="flex flex-col">
                    <span className="font-semibold text-foreground">{entry.token.symbol}</span>
                    <span className="text-xs font-normal text-muted-foreground">
                      {entry.token.name}
                    </span>
                  </span>
                </span>
              </th>
              <td className="px-4 py-2.5">
                <AddressCell
                  id={`${entry.token.key}-visible`}
                  address={entry.visible}
                  name={copy.visibleLabel(entry.token.publicSymbol)}
                  copier={copier}
                />
              </td>
              <td className="px-4 py-2.5">
                <AddressCell
                  id={`${entry.token.key}-hidden`}
                  address={entry.hidden}
                  name={copy.hiddenLabel(entry.token.hiddenSymbol)}
                  copier={copier}
                />
              </td>
              <td className="px-4 py-2.5 text-sm text-muted-foreground">{entry.price}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Snippets({ copier }: { copier: Copier }) {
  return (
    <div className="flex flex-col gap-4">
      {SNIPPETS.map((snippet) => (
        <article
          key={snippet.key}
          aria-labelledby={`snippet-${snippet.key}`}
          className={cn(card, "flex flex-col gap-3")}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h3 id={`snippet-${snippet.key}`} className="text-lg font-semibold text-foreground">
                {snippet.title}
              </h3>
              <p className="text-sm text-muted-foreground">{snippet.body}</p>
            </div>
            <CopyButton
              id={`snippet-${snippet.key}`}
              text={snippet.code}
              label={copy.copyCode(snippet.title)}
              done={copy.codeCopied}
              copier={copier}
            />
          </div>
          <pre className="overflow-x-auto rounded-[16px] bg-surface-2 p-4 font-mono text-[13px] leading-relaxed text-foreground">
            <code>{snippet.code}</code>
          </pre>
        </article>
      ))}
    </div>
  );
}

export function DevelopersPage() {
  const copier = useCopy();
  return (
    <div className="mx-auto flex w-full max-w-[960px] flex-col gap-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-semibold text-foreground">{copy.title}</h1>
          <p className="max-w-2xl text-muted-foreground">{copy.intro}</p>
          <p className="mt-2 inline-flex w-fit items-center rounded-full bg-surface-2 px-3 py-1 text-sm font-semibold text-foreground">
            {copy.network(bscTestnetDeployment.chainId)}
          </p>
        </div>
        <a
          href={siteConfig.repoUrl}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 font-semibold text-foreground outline-none hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-accent/25"
          {...external}
        >
          {copy.repo}
          <ArrowRightUpIcon className="size-4" />
        </a>
      </header>

      <Section id="contracts" title={copy.contractsTitle} lead={copy.contractsLead}>
        <Contracts copier={copier} />
      </Section>

      <Section id="tokens" title={copy.tokensTitle} lead={copy.tokensLead}>
        <Tokens entries={TOKENS} caption={copy.tokensCaption} copier={copier} />
      </Section>

      {OFFICIAL.length > 0 && (
        <Section id="bnb-chain-tokens" title={copy.officialTitle} lead={copy.officialLead}>
          <Tokens entries={OFFICIAL} caption={copy.officialCaption} copier={copier} />
        </Section>
      )}

      <Section id="integrate" title={copy.integrateTitle} lead={copy.integrateLead}>
        <Snippets copier={copier} />
      </Section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section aria-labelledby="prices-heading" className={cn(card, "flex flex-col gap-3")}>
          <h2 id="prices-heading" className="text-lg font-semibold text-foreground">
            {copy.pricesTitle}
          </h2>
          <p className="text-muted-foreground">
            {copy.pricesBody(PYTH_MAX_AGE.toString(), POOL_FEE_BPS)}
          </p>
          <a
            href={PYTH_DOCS_URL}
            className="mt-auto inline-flex w-fit items-center gap-1 font-semibold text-foreground underline-offset-4 hover:underline"
            {...external}
          >
            {copy.pricesLink}
            <ArrowRightUpIcon className="size-4" />
          </a>
        </section>
        <section aria-labelledby="package-heading" className={cn(card, "flex flex-col gap-3")}>
          <h2 id="package-heading" className="text-lg font-semibold text-foreground">
            {copy.packageTitle}
          </h2>
          <p className="text-muted-foreground">{copy.packageBody}</p>
        </section>
      </div>
    </div>
  );
}
