import { cn } from "cn";
import { ButtonLink } from "@/components/ui/button";
import { CheckCircleIcon, EyeClosedIcon } from "@/components/ui/icons";
import { privacyCopy } from "../copy";
import { VIEWERS, VISIBILITY } from "../lib/visibility";

const copy = privacyCopy.table;

function Cell({ sees }: { sees: boolean }) {
  return (
    <td className="px-3 py-3 text-center">
      <span
        className={cn(
          "inline-flex size-7 items-center justify-center rounded-full",
          sees ? "bg-accent-soft text-accent" : "bg-surface-3 text-muted-foreground"
        )}
      >
        {sees ? <CheckCircleIcon className="size-4" /> : <EyeClosedIcon className="size-4" />}
        <span className="sr-only">{sees ? copy.sees : copy.hidden}</span>
      </span>
    </td>
  );
}

export function WhoSeesTable() {
  return (
    <section aria-label={copy.title} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3 px-2">
        <h2 className="text-xl font-semibold">{copy.title}</h2>
        <ButtonLink href="/sharing" size="chip" variant="outline">
          {copy.manage}
        </ButtonLink>
      </div>
      <div className="overflow-x-auto rounded-[24px] bg-surface p-2 shadow-card">
        <table className="w-full min-w-[560px] border-separate border-spacing-0 text-sm">
          <caption className="px-3 pt-2 pb-3 text-left text-sm text-muted-foreground">
            {copy.caption}
          </caption>
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th scope="col" className="px-3 py-2 text-left font-semibold">
                {copy.what}
              </th>
              {VIEWERS.map((viewer) => (
                <th key={viewer} scope="col" className="px-3 py-2 text-center font-semibold">
                  {copy.columns[viewer]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {VISIBILITY.map(({ row, sees }) => (
              <tr key={row} className="[&>*]:border-t [&>*]:border-border">
                <th scope="row" className="px-3 py-3 text-left font-semibold">
                  {copy.rows[row]}
                </th>
                {VIEWERS.map((viewer) => (
                  <Cell key={viewer} sees={sees[viewer]} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
