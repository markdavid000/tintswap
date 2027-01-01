import { InfoTip } from "@/components/shared/info-tip";
import { EyeClosedIcon, EyeIcon } from "@/components/ui/icons";
import { howItWorksCopy as copy } from "../copy";
import { LearnMore } from "./learn-more";
import { StepFlow } from "./step-flow";
import { VisibilityMatrix } from "./visibility-matrix";

function TwoViews() {
  return (
    <section aria-labelledby="two-views-heading" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="two-views-heading" className="text-2xl font-semibold text-foreground">
          {copy.compare.title}
        </h2>
        <InfoTip label={copy.compare.about}>{copy.compare.caption}</InfoTip>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <div className="flex items-center gap-4 rounded-[24px] bg-success-soft p-5">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-surface text-success">
            <EyeIcon className="size-5" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-[15px] text-muted-foreground sm:text-base">
              {copy.compare.you}
            </span>
            <span className="text-2xl font-semibold text-success">{copy.compare.youValue}</span>
          </span>
        </div>
        <div className="flex items-center gap-4 rounded-[24px] bg-hidden-soft p-5">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-surface text-muted-foreground">
            <EyeClosedIcon className="size-5" />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-[15px] text-muted-foreground sm:text-base">
              {copy.compare.everyone}
            </span>
            <span className="font-mono text-2xl font-semibold whitespace-nowrap text-foreground">
              {copy.compare.everyoneValue}
            </span>
          </span>
        </div>
      </div>
    </section>
  );
}

export function HowItWorksPage() {
  return (
    <div className="mx-auto flex w-full max-w-[960px] flex-col gap-10">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold text-foreground">{copy.title}</h1>
        <p className="max-w-2xl text-[15px] text-muted-foreground sm:text-base">{copy.intro}</p>
      </header>

      <StepFlow />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-6">
        <TwoViews />
        <section aria-labelledby="matrix-heading" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 id="matrix-heading" className="text-2xl font-semibold text-foreground">
              {copy.matrix.title}
            </h2>
            <InfoTip label={copy.matrix.about}>{copy.matrix.note}</InfoTip>
          </div>
          <VisibilityMatrix />
        </section>
      </div>

      <LearnMore />
    </div>
  );
}
