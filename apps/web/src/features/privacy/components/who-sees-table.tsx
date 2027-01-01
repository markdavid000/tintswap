"use client";

import { cn } from "cn";
import { Fragment, useState } from "react";
import { InfoNote } from "@/components/shared/info-note";
import { ButtonLink } from "@/components/ui/button";
import { ChevronDownIcon, EyeClosedIcon, EyeIcon } from "@/components/ui/icons";
import { privacyCopy } from "../copy";
import { VIEWERS, VISIBILITY, type VisibilityRow } from "../lib/visibility";

const copy = privacyCopy.who;
const cell = "w-[60px] px-0 text-center sm:w-[104px]";

function Mark({ sees }: { sees: boolean }) {
  return (
    <td className={cn(cell, "py-3")}>
      <span
        className={cn(
          "inline-flex size-7 items-center justify-center rounded-full sm:size-8",
          sees
            ? "bg-accent-soft text-foreground"
            : "border border-dashed border-border text-muted-foreground"
        )}
      >
        {sees ? <EyeIcon className="size-[18px]" /> : <EyeClosedIcon className="size-[18px]" />}
        <span className="sr-only">{sees ? copy.sees : copy.hidden}</span>
      </span>
    </td>
  );
}

export function WhoSeesTable() {
  const [open, setOpen] = useState<VisibilityRow | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-[24px] bg-surface p-2 shadow-card">
        <table className="w-full table-fixed border-separate border-spacing-0">
          <thead>
            <tr className="text-sm font-semibold text-muted-foreground">
              <th scope="col" className="px-3 pt-3 pb-2 text-left">
                {copy.what}
              </th>
              {VIEWERS.map((viewer) => (
                <th key={viewer} scope="col" className={cn(cell, "pt-3 pb-2")}>
                  {copy.columns[viewer]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {VISIBILITY.map(({ row, sees }) => {
              const expanded = open === row;
              const text = copy.rows[row];
              return (
                <Fragment key={row}>
                  <tr className="[&>*]:border-t [&>*]:border-border">
                    <th scope="row" className="py-1.5 pr-1 text-left font-normal">
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-controls={`who-${row}`}
                        aria-label={copy.more(text.label)}
                        onClick={() => setOpen(expanded ? null : row)}
                        className="flex w-full cursor-pointer items-start gap-1.5 rounded-[12px] px-2 py-1.5 text-left text-[15px] font-semibold text-foreground transition-colors outline-none hover:bg-surface-2 focus-visible:ring-4 focus-visible:ring-accent/25 sm:text-base"
                      >
                        <span className="min-w-0 flex-1">{text.label}</span>
                        <ChevronDownIcon
                          className={cn(
                            "mt-1 size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none",
                            expanded && "rotate-180"
                          )}
                        />
                      </button>
                    </th>
                    {VIEWERS.map((viewer) => (
                      <Mark key={viewer} sees={sees[viewer]} />
                    ))}
                  </tr>
                  <tr id={`who-${row}`} hidden={!expanded}>
                    <td
                      colSpan={VIEWERS.length + 1}
                      className="px-3 pb-3 text-[15px] text-muted-foreground sm:text-base"
                    >
                      {text.detail}
                    </td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col gap-3 px-2 sm:flex-row sm:items-start sm:justify-between">
        <InfoNote>{copy.note}</InfoNote>
        <ButtonLink href="/sharing" size="chip" variant="outline" className="w-fit shrink-0">
          {copy.manage}
        </ButtonLink>
      </div>
    </div>
  );
}
