"use client";

import { Button } from "@/components/ui/button";
import { CheckCircleIcon, CopyIcon } from "@/components/ui/icons";
import { useCopy } from "../hooks/use-copy";

interface CopyButtonProps {
  text: string;
  label: string;
  done: string;
}

export function CopyButton({ text, label, done }: CopyButtonProps) {
  const { copied, copy } = useCopy();
  return (
    <Button variant="ghost" size="icon" aria-label={label} onClick={() => void copy(text, done)}>
      {copied ? (
        <CheckCircleIcon className="size-4 text-success" />
      ) : (
        <CopyIcon className="size-4" />
      )}
    </Button>
  );
}
