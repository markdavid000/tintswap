"use client";

import { Button } from "@/components/ui/button";
import { sharedCopy } from "./copy";
import { InfoTip } from "./info-tip";

interface StepByStepProps {
  disabled: boolean;
  onPress: () => void;
}

export function StepByStep({ disabled, onPress }: StepByStepProps) {
  const copy = sharedCopy.wallet;
  return (
    <div className="flex items-center justify-center gap-1">
      <Button variant="ghost" disabled={disabled} onClick={onPress}>
        {copy.stepByStep}
      </Button>
      <InfoTip label={copy.stepByStepInfo}>{copy.stepByStepTip}</InfoTip>
    </div>
  );
}
