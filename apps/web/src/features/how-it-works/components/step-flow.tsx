import { cn } from "cn";
import type { ComponentType } from "react";
import { EyeClosedIcon, EyeIcon, ReceiveIcon, SwitchIcon } from "@/components/ui/icons";
import { howItWorksCopy as copy } from "../copy";

type StepKey = (typeof copy.steps)[number]["key"];

const STEP_ICON: Record<StepKey, ComponentType<{ className?: string }>> = {
  get: ReceiveIcon,
  shield: EyeClosedIcon,
  use: SwitchIcon,
  unshield: EyeIcon,
};

const HIDDEN_STEPS: ReadonlySet<StepKey> = new Set(["shield", "use"]);

export function StepFlow() {
  return (
    <ol aria-label={copy.stepsLabel} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {copy.steps.map((step, index) => {
        const Icon = STEP_ICON[step.key];
        const isHidden = HIDDEN_STEPS.has(step.key);
        return (
          <li
            key={step.key}
            aria-labelledby={`step-${step.key}`}
            className="flex items-start gap-4 rounded-[24px] bg-surface p-4 shadow-card sm:flex-col sm:gap-3 sm:p-5"
          >
            <span
              className={cn(
                "inline-flex size-11 shrink-0 items-center justify-center rounded-full",
                isHidden ? "bg-accent text-accent-foreground" : "bg-surface-2 text-foreground"
              )}
            >
              <Icon className="size-5" />
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-sm font-semibold text-muted-foreground tabular-nums">
                {copy.stepLabel(index + 1)}
              </span>
              <h3 id={`step-${step.key}`} className="text-lg font-semibold text-foreground">
                {step.title}
              </h3>
              <p className="text-[15px] text-muted-foreground sm:text-base">{step.body}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
