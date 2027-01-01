import { AddressAvatar } from "@/components/shared/address-avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CopyIcon } from "@/components/ui/icons";
import { shortAddress } from "@/lib/address";
import { portfolioCopy } from "../copy";

const copy = portfolioCopy.receive;

interface ReceiveDialogProps {
  address: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCopy: () => void;
}

export function ReceiveDialog({ address, open, onOpenChange, onCopy }: ReceiveDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col items-center p-6 sm:max-w-[400px]">
        <DialogTitle className="text-lg font-semibold">{copy.title}</DialogTitle>
        <AddressAvatar address={address} className="mt-5 size-20" />
        <p className="mt-4 font-heading text-2xl font-semibold tracking-tight tabular-nums">
          {shortAddress(address)}
        </p>
        <DialogDescription className="mt-2 max-w-80 text-center text-[15px] text-muted-foreground sm:text-base">
          {copy.hint}
        </DialogDescription>
        <Button size="main" className="mt-6 h-12 rounded-full text-base" onClick={onCopy}>
          <CopyIcon />
          {copy.copy}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
