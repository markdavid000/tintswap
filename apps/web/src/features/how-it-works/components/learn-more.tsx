"use client";

import { type ReactNode, useId, useState } from "react";
import { cn } from "cn";
import { Collapse } from "@/components/shared/collapse";
import { ButtonLink } from "@/components/ui/button";
import { ChevronDownIcon } from "@/components/ui/icons";
import { howItWorksCopy as copy } from "../copy";
import { SwapLegsDiagram } from "./diagrams";

const body = "text-[15px] text-muted-foreground sm:text-base";

interface TopicProps {
  id: keyof typeof copy.learnMore.topics;
  children: ReactNode;
}

function Topic({ id, children }: TopicProps) {
  const topic = copy.learnMore.topics[id];
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-[20px] px-4 py-4 text-left outline-none hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-accent/25 sm:px-5"
      >
        <span className="flex flex-col gap-0.5">
          <span className="font-heading text-lg font-semibold text-foreground">{topic.title}</span>
          <span className="text-[15px] text-muted-foreground">{topic.hint}</span>
        </span>
        <ChevronDownIcon
          className={cn(
            "size-5 shrink-0 text-muted-foreground transition-transform duration-300 ease-(--ease-out-soft) motion-reduce:transition-none",
            open && "rotate-180"
          )}
        />
      </button>
      <Collapse open={open} id={panelId}>
        <div className="flex flex-col gap-5 px-4 pt-1 pb-5 sm:px-5">{children}</div>
      </Collapse>
    </div>
  );
}

function Flows() {
  return (
    <>
      <p className={body}>{copy.flowsLead}</p>
      <ol className="flex flex-col gap-4">
        {copy.flows.map((flow, index) => (
          <li
            key={flow.key}
            aria-labelledby={`flow-${flow.key}`}
            className="flex flex-col gap-2 rounded-[20px] bg-surface-2 p-4"
          >
            <h4
              id={`flow-${flow.key}`}
              className="flex items-center gap-3 font-heading font-semibold text-foreground"
            >
              <span
                aria-hidden
                className="inline-flex size-7 items-center justify-center rounded-full bg-surface text-sm tabular-nums"
              >
                {index + 1}
              </span>
              {flow.title}
            </h4>
            <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[15px] text-muted-foreground marker:text-faint-foreground sm:text-base">
              {flow.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
            <p className="text-[15px] font-semibold text-foreground sm:text-base">{flow.seen}</p>
          </li>
        ))}
      </ol>
      <SwapLegsDiagram />
    </>
  );
}

function Points({ items }: { items: readonly { title: string; body: string }[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <li key={item.title} className="flex flex-col gap-1 rounded-[20px] bg-surface-2 p-4">
          <h4 className="font-heading font-semibold text-foreground">{item.title}</h4>
          <p className={body}>{item.body}</p>
        </li>
      ))}
    </ul>
  );
}

export function LearnMore() {
  return (
    <section aria-labelledby="learn-more-heading" className="flex flex-col gap-4">
      <h2 id="learn-more-heading" className="text-2xl font-semibold text-foreground">
        {copy.learnMore.title}
      </h2>
      <div className="flex flex-col divide-y divide-border rounded-[24px] bg-surface p-2 shadow-card">
        <Topic id="flows">
          <Flows />
        </Topic>
        <Topic id="fhe">
          <p className={body}>{copy.fhe.lead}</p>
          <Points items={copy.fhe.points} />
        </Topic>
        <Topic id="limits">
          <p className={body}>{copy.limits.lead}</p>
          <Points items={copy.limits.items} />
        </Topic>
        <Topic id="check">
          <p className={body}>{copy.checkBody}</p>
          <ButtonLink href="/developers" variant="outline" className="w-fit">
            {copy.developersLink}
          </ButtonLink>
        </Topic>
      </div>
    </section>
  );
}
