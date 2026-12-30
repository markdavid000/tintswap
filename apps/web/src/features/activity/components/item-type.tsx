import { cn } from "cn";
import {
  CheckCircleIcon,
  EyeClosedIcon,
  ReceiveIcon,
  SendIcon,
  SwitchIcon,
  WrenchIcon,
} from "@/components/ui/icons";
import type { ItemIcon } from "../lib/describe";

const ICONS = {
  swap: SwitchIcon,
  send: SendIcon,
  receive: ReceiveIcon,
  shield: EyeClosedIcon,
  claim: CheckCircleIcon,
  app: WrenchIcon,
} as const;

export function ItemTypeIcon({ icon, className }: { icon: ItemIcon; className?: string }) {
  const Icon = ICONS[icon];
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-2 text-foreground",
        className
      )}
    >
      <Icon className="size-4" />
    </span>
  );
}
