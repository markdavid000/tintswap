import { cn } from "cn";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { CheckCircleIcon, EyeClosedIcon, EyeIcon } from "@/components/ui/icons";
import { howItWorksCopy as copy } from "../copy";
import { AmountJourneyDiagram, SwapLegsDiagram } from "./diagrams";

type SectionKey = keyof typeof copy.sections;

const SECTION_ORDER: readonly SectionKey[] = ["overview", "flows", "table", "fhe", "limits"];

const card = "rounded-[24px] bg-surface p-5 shadow-card sm:p-6";

function Section({ id, lead, children }: { id: SectionKey; lead?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="flex scroll-mt-6 flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-heading`} className="text-2xl font-semibold text-foreground">
          {copy.sections[id]}
        </h2>
        {lead && <p className="text-muted-foreground">{lead}</p>}
      </div>
      {children}
    </section>
  );
}

function Diagram({ children }: { children: ReactNode }) {
  return (
    <div className={cn(card, "overflow-x-auto")}>
      <div className="min-w-[560px]">{children}</div>
    </div>
  );
}

function VisibilityList({
  heading,
  items,
  hidden,
}: {
  heading: string;
  items: readonly string[];
  hidden: boolean;
}) {
  const Icon = hidden ? EyeClosedIcon : EyeIcon;
  return (
    <div className={cn(card, "flex flex-col gap-3")}>
      <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
        <span
          className={cn(
            "inline-flex size-8 items-center justify-center rounded-full",
            hidden ? "bg-accent text-accent-foreground" : "bg-surface-2 text-foreground"
          )}
        >
          <Icon className="size-4" />
        </span>
        {heading}
      </h3>
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item} className="text-muted-foreground">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Flows() {
  return (
    <ol className="grid gap-4 md:grid-cols-2">
      {copy.flows.map((flow, index) => (
        <li
          key={flow.key}
          aria-labelledby={`flow-${flow.key}`}
          className={cn(card, "flex flex-col gap-3", flow.key === "swap" && "md:col-span-2")}
        >
          <h3
            id={`flow-${flow.key}`}
            className="flex items-center gap-3 text-lg font-semibold text-foreground"
          >
            <span
              aria-hidden
              className="inline-flex size-8 items-center justify-center rounded-full bg-surface-2 text-sm tabular-nums"
            >
              {index + 1}
            </span>
            {flow.title}
          </h3>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-muted-foreground marker:text-faint-foreground">
            {flow.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="mt-auto rounded-[16px] bg-surface-2 px-4 py-3 text-sm text-foreground">
            {flow.seen}
          </p>
        </li>
      ))}
    </ol>
  );
}

function Mark({ visible }: { visible: boolean }) {
  return visible ? (
    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
      <CheckCircleIcon className="size-4 text-success" />
      {copy.table.yes}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
      <EyeClosedIcon className="size-4" />
      {copy.table.no}
    </span>
  );
}

function VisibilityTable() {
  const [information, you, recipient, everyone] = copy.table.columns;
  return (
    <div className={cn(card, "overflow-x-auto p-2 sm:p-2")}>
      <table className="w-full min-w-[520px] border-collapse text-left">
        <caption className="sr-only">{copy.table.caption}</caption>
        <thead>
          <tr className="text-sm text-muted-foreground">
            <th scope="col" className="px-4 py-3 font-semibold">
              {information}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {you}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {recipient}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {everyone}
            </th>
          </tr>
        </thead>
        <tbody>
          {copy.table.rows.map((row) => (
            <tr key={row.label} className="border-t border-border">
              <th scope="row" className="px-4 py-3 font-semibold text-foreground">
                {row.label}
              </th>
              <td className="px-4 py-3">
                <Mark visible={row.you} />
              </td>
              <td className="px-4 py-3">
                <Mark visible={row.recipient} />
              </td>
              <td className="px-4 py-3">
                <Mark visible={row.everyone} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function HowItWorksPage() {
  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-12">
      <header className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-semibold text-foreground">{copy.title}</h1>
          <p className="max-w-2xl text-muted-foreground">{copy.intro}</p>
        </div>
        <nav aria-label={copy.contents}>
          <ul className="flex flex-wrap gap-2">
            {SECTION_ORDER.map((key) => (
              <li key={key}>
                <a
                  href={`#${key}`}
                  className="inline-flex h-8 items-center rounded-full bg-surface-2 px-3 text-sm font-semibold text-foreground outline-none hover:bg-surface-3 focus-visible:ring-4 focus-visible:ring-accent/25"
                >
                  {copy.sections[key]}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <Section id="overview" lead={copy.overview.lead}>
        <div className="grid gap-4 sm:grid-cols-2">
          <VisibilityList heading={copy.overview.hiddenTitle} items={copy.overview.hidden} hidden />
          <VisibilityList
            heading={copy.overview.publicTitle}
            items={copy.overview.public}
            hidden={false}
          />
        </div>
        <Diagram>
          <AmountJourneyDiagram />
        </Diagram>
      </Section>

      <Section id="flows" lead={copy.flowsLead}>
        <Flows />
        <Diagram>
          <SwapLegsDiagram />
        </Diagram>
      </Section>

      <Section id="table" lead={copy.table.lead}>
        <VisibilityTable />
        <p className="text-sm text-muted-foreground">{copy.table.note}</p>
      </Section>

      <Section id="fhe" lead={copy.fhe.lead}>
        <div className="grid gap-4 sm:grid-cols-2">
          {copy.fhe.points.map((point) => (
            <div key={point.title} className={cn(card, "flex flex-col gap-2")}>
              <h3 className="text-lg font-semibold text-foreground">{point.title}</h3>
              <p className="text-muted-foreground">{point.body}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section id="limits" lead={copy.limits.lead}>
        <ul className={cn(card, "flex flex-col divide-y divide-border py-2 sm:py-2")}>
          {copy.limits.items.map((item) => (
            <li key={item.title} className="flex flex-col gap-1 py-4">
              <h3 className="font-semibold text-foreground">{item.title}</h3>
              <p className="text-muted-foreground">{item.body}</p>
            </li>
          ))}
        </ul>
        <div className={cn(card, "flex flex-col items-start gap-3 bg-surface-2")}>
          <h3 className="text-lg font-semibold text-foreground">{copy.checkTitle}</h3>
          <p className="text-muted-foreground">{copy.checkBody}</p>
          <ButtonLink href="/developers" variant="outline">
            {copy.developersLink}
          </ButtonLink>
        </div>
      </Section>
    </div>
  );
}
