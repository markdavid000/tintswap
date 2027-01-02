import { POOL_FEE_BPS, SIGNED_MAX_AGE, bscTestnetDeployment } from "@tintswap/contracts";
import type { ReactNode } from "react";
import { ArrowRightUpIcon, InfoCircleIcon } from "@/components/ui/icons";
import { InfoTip } from "@/components/shared/info-tip";
import { siteConfig } from "@/config/site";
import { developersCopy as copy } from "../copy";
import { PRICE_DOCS_URL, contractEntries, snippetAddresses, tokenEntries } from "../lib/directory";
import { CodeBlock } from "./code-block";
import { ContractList } from "./contract-list";
import { SwitchPanels } from "./switch-panels";
import { TokenTable } from "./token-table";

type SectionKey = keyof typeof copy.nav;

const SECTION_ORDER: readonly SectionKey[] = ["contracts", "tokens", "integrate", "reference"];
const SNIPPET_ORDER = ["balance", "swap", "faucet"] as const;
const external = { target: "_blank", rel: "noopener noreferrer" } as const;
const card = "flex flex-col gap-3 rounded-[24px] bg-surface p-5 shadow-card sm:p-6";
const note = "text-[15px] text-muted-foreground sm:text-base";

interface SectionProps {
  id: SectionKey;
  info?: ReactNode;
  children: ReactNode;
}

function Section({ id, info, children }: SectionProps) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="flex scroll-mt-6 flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id={`${id}-heading`} className="text-2xl font-semibold text-foreground">
          {copy.nav[id]}
        </h2>
        {info && <InfoTip label={copy.about(copy.nav[id])}>{info}</InfoTip>}
      </div>
      {children}
    </section>
  );
}

function Tokens() {
  const tintswap = <TokenTable entries={tokenEntries("tintswap")} caption={copy.tokensCaption} />;
  const official = tokenEntries("bnb-chain");
  if (official.length === 0) return tintswap;
  return (
    <SwitchPanels
      label={copy.tokenSets}
      panels={[
        { value: "tintswap", label: copy.tintswapSet, content: tintswap },
        {
          value: "bnb-chain",
          label: copy.officialSet,
          content: <TokenTable entries={official} caption={copy.officialCaption} />,
        },
      ]}
    />
  );
}

function Snippets() {
  const addresses = snippetAddresses();
  const [first, ...rest] = SNIPPET_ORDER.map((key) => {
    const snippet = copy.snippets[key];
    return {
      value: key,
      label: copy.snippetTabLabels[key],
      content: (
        <article aria-labelledby={`snippet-${key}`} className={card}>
          <div className="flex flex-col gap-1">
            <h3 id={`snippet-${key}`} className="text-lg font-semibold text-foreground">
              {snippet.title}
            </h3>
            <p className={note}>{snippet.body}</p>
          </div>
          <CodeBlock code={snippet.code(addresses)} title={snippet.title} />
        </article>
      ),
    };
  });
  if (!first) return null;
  return <SwitchPanels label={copy.snippetTabs} panels={[first, ...rest]} />;
}

function Reference() {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <article aria-labelledby="prices-heading" className={card}>
        <h3 id="prices-heading" className="text-lg font-semibold text-foreground">
          {copy.pricesTitle}
        </h3>
        <p className={note}>{copy.pricesBody(SIGNED_MAX_AGE.toString(), POOL_FEE_BPS)}</p>
        <a
          href={PRICE_DOCS_URL}
          className="mt-auto inline-flex w-fit items-center gap-1 rounded-full font-semibold text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-4 focus-visible:ring-accent/25"
          {...external}
        >
          {copy.pricesLink}
          <ArrowRightUpIcon className="size-4" />
        </a>
      </article>
      <article aria-labelledby="package-heading" className={card}>
        <h3 id="package-heading" className="text-lg font-semibold text-foreground">
          {copy.packageTitle}
        </h3>
        <p className={note}>{copy.packageBody}</p>
      </article>
    </div>
  );
}

export function DevelopersPage() {
  return (
    <div className="mx-auto flex w-full max-w-[960px] flex-col gap-12">
      <header className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-3xl font-semibold text-foreground">{copy.title}</h1>
            <p className="max-w-2xl text-[15px] text-muted-foreground sm:text-base">{copy.intro}</p>
          </div>
          <a
            href={siteConfig.repoUrl}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 font-semibold text-foreground outline-none hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-accent/25"
            {...external}
          >
            {copy.repo}
            <ArrowRightUpIcon className="size-4" />
          </a>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="inline-flex items-center gap-2 rounded-full bg-surface-2 px-3 py-1.5 text-sm font-semibold text-foreground">
            <InfoCircleIcon className="size-4 text-muted-foreground" />
            {copy.network(bscTestnetDeployment.chainId)}
          </p>
          <nav aria-label={copy.contents}>
            <ul className="flex flex-wrap gap-2">
              {SECTION_ORDER.map((key) => (
                <li key={key}>
                  <a
                    href={`#${key}`}
                    className="inline-flex h-8 items-center rounded-full border border-border px-3 text-sm font-semibold text-foreground outline-none hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-accent/25"
                  >
                    {copy.nav[key]}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <Section id="contracts" info={copy.contractsLead}>
        <ContractList contracts={contractEntries()} />
      </Section>

      <Section
        id="tokens"
        info={
          <span className="flex flex-col gap-2">
            <span>{copy.tokensLead}</span>
            <span>{copy.officialLead}</span>
          </span>
        }
      >
        <Tokens />
      </Section>

      <Section id="integrate" info={copy.integrateLead}>
        <Snippets />
      </Section>

      <Section id="reference">
        <Reference />
      </Section>
    </div>
  );
}
