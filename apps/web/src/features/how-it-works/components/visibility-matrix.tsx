import { EyeClosedIcon, EyeIcon } from "@/components/ui/icons";
import { howItWorksCopy as copy } from "../copy";

const AUDIENCES = ["you", "recipient", "everyone"] as const;
const iconHeading = "px-2 py-3 text-center text-sm font-semibold text-muted-foreground sm:px-4";

function Sight({ visible }: { visible: boolean }) {
  return visible ? (
    <span className="inline-flex size-9 items-center justify-center rounded-full bg-success-soft text-success">
      <EyeIcon className="size-[18px]" />
      <span className="sr-only">{copy.matrix.sees}</span>
    </span>
  ) : (
    <span className="inline-flex size-9 items-center justify-center rounded-full bg-hidden-soft text-muted-foreground">
      <EyeClosedIcon className="size-[18px]" />
      <span className="sr-only">{copy.matrix.hidden}</span>
    </span>
  );
}

export function VisibilityMatrix() {
  return (
    <div className="flex flex-col gap-3 rounded-[24px] bg-surface p-2 shadow-card">
      <table className="w-full border-collapse">
        <caption className="sr-only">{copy.matrix.caption}</caption>
        <thead>
          <tr>
            <th
              scope="col"
              className="px-3 py-3 text-left text-sm font-semibold text-muted-foreground sm:px-4"
            >
              {copy.matrix.columns.information}
            </th>
            {AUDIENCES.map((audience) => (
              <th key={audience} scope="col" className={iconHeading}>
                {copy.matrix.columns[audience]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {copy.matrix.rows.map((row) => (
            <tr key={row.key} className="border-t border-border">
              <th
                scope="row"
                className="px-3 py-2.5 text-left text-[15px] font-semibold text-foreground sm:px-4 sm:text-base"
              >
                {row.label}
              </th>
              {AUDIENCES.map((audience) => (
                <td key={audience} className="px-2 py-2.5 text-center sm:px-4">
                  <Sight visible={row[audience]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border px-3 pt-3 pb-2 text-sm text-muted-foreground sm:px-4">
        <span className="inline-flex items-center gap-2">
          <EyeIcon className="size-4 text-success" />
          {copy.matrix.sees}
        </span>
        <span className="inline-flex items-center gap-2">
          <EyeClosedIcon className="size-4" />
          {copy.matrix.hidden}
        </span>
      </div>
    </div>
  );
}
