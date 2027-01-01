"use client";

import type { Address } from "viem";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CheckCircleIcon, DangerCircleIcon, EyeIcon } from "@/components/ui/icons";
import { shortAddress } from "@/lib/address";
import { sharingCopy } from "../copy";

const copy = sharingCopy.give.confirm;

interface ShareConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recipient: Address | null;
  length: string;
  onConfirm: () => void;
}

export function ShareConfirmDialog({
  open,
  onOpenChange,
  recipient,
  length,
  onConfirm,
}: ShareConfirmDialogProps) {
  const points = [
    {
      key: "reveal",
      Icon: EyeIcon,
      text: copy.reveal(recipient ? shortAddress(recipient) : "", length),
    },
    { key: "move", Icon: CheckCircleIcon, text: copy.cannotMove },
    { key: "undo", Icon: DangerCircleIcon, text: copy.cannotUndo },
  ];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col gap-5 p-5">
        <DialogTitle className="text-lg font-semibold">{copy.title}</DialogTitle>
        <DialogDescription className="sr-only">{copy.description}</DialogDescription>
        <ul className="flex flex-col gap-3">
          {points.map(({ key, Icon, text }) => (
            <li key={key} className="flex items-start gap-3">
              <span
                aria-hidden
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-2 text-foreground"
              >
                <Icon className="size-[18px]" />
              </span>
              <span className="pt-1.5 text-[15px] text-foreground md:text-base">{text}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2">
          <Button size="main" onClick={onConfirm}>
            {copy.share(length)}
          </Button>
          <Button variant="ghost" size="main" onClick={() => onOpenChange(false)}>
            {copy.cancel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
