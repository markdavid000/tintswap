import { bscTestnetDeployment } from "@tintswap/contracts";
import { InfoTip } from "@/components/shared/info-tip";
import { ButtonLink } from "@/components/ui/button";
import { ArrowRightUpIcon } from "@/components/ui/icons";
import { explorerAddressUrl } from "@/config/chain";
import { howItWorksCopy as copy } from "../copy";

const SWAPS = ["buy", "sell", "refund"] as const;
const body = "text-[15px] text-muted-foreground sm:text-base";

export function SwapTrace() {
  return (
    <>
      <p className={body}>{copy.trace.lead}</p>
      <div className="flex flex-col gap-2 rounded-[20px] bg-surface-2 p-2">
        <div className="flex items-center justify-between gap-3 pl-3">
          <h4 className="font-heading font-semibold text-foreground">{copy.trace.tableTitle}</h4>
          <InfoTip label={copy.trace.source}>{copy.trace.sourceNote}</InfoTip>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse">
            <caption className="sr-only">{copy.trace.caption}</caption>
            <thead>
              <tr>
                <th
                  scope="col"
                  className="px-3 py-2.5 text-left text-sm font-semibold text-muted-foreground"
                >
                  {copy.trace.columns.detail}
                </th>
                {SWAPS.map((swap) => (
                  <th
                    key={swap}
                    scope="col"
                    className="px-3 py-2.5 text-right text-sm font-semibold text-muted-foreground"
                  >
                    {copy.trace.columns[swap]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {copy.trace.rows.map((row) => (
                <tr key={row.key} className="border-t border-border">
                  <th
                    scope="row"
                    className="px-3 py-2.5 text-left text-[15px] font-semibold text-foreground sm:text-base"
                  >
                    {row.label}
                  </th>
                  {SWAPS.map((swap) => (
                    <td
                      key={swap}
                      className="px-3 py-2.5 text-right font-mono text-sm text-foreground tabular-nums"
                    >
                      {row[swap]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <h4 className="font-heading font-semibold text-foreground">{copy.trace.bscscanTitle}</h4>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[15px] text-muted-foreground marker:text-faint-foreground sm:text-base">
          {copy.trace.bscscanSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>
      <div className="flex flex-wrap gap-2">
        <ButtonLink
          href={explorerAddressUrl(bscTestnetDeployment.pool)}
          target="_blank"
          rel="noopener noreferrer"
          variant="outline"
          className="w-fit"
        >
          {copy.trace.bscscanLink}
          <ArrowRightUpIcon className="size-4" />
        </ButtonLink>
        <ButtonLink href="/developers" variant="outline" className="w-fit">
          {copy.developersLink}
        </ButtonLink>
      </div>
    </>
  );
}
