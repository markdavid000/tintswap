"use client";

import { useAction } from "@/hooks/use-action";
import { activityCopy } from "../copy";

export function useCopyText() {
  const action = useAction({
    id: "activity-copy",
    working: activityCopy.details.copying,
    confirmInWallet: activityCopy.details.copying,
    done: activityCopy.details.copied,
    run: async (_report, text: string) => {
      await navigator.clipboard.writeText(text);
    },
  });
  return action.start;
}
