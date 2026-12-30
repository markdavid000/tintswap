import Link from "next/link";
import { EyeClosedIcon, ReceiveIcon, SendIcon, SwitchIcon } from "@/components/ui/icons";
import { portfolioCopy } from "../copy";

const copy = portfolioCopy.overview;

const TILE =
  "flex h-[104px] cursor-pointer flex-col justify-between rounded-[20px] bg-accent-soft p-4 text-left text-accent transition-[background-color,scale] outline-none hover:bg-accent/15 focus-visible:ring-4 focus-visible:ring-accent/25 active:scale-[0.98]";

export function ActionTiles({ onReceive }: { onReceive: () => void }) {
  return (
    <nav aria-label={copy.actions} className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      <Link href="/send" className={TILE}>
        <SendIcon className="size-7" />
        <span className="text-lg font-semibold">{copy.send}</span>
      </Link>
      <button type="button" onClick={onReceive} className={TILE}>
        <ReceiveIcon className="size-7" />
        <span className="text-lg font-semibold">{copy.receive}</span>
      </button>
      <Link href="/shield" className={TILE}>
        <EyeClosedIcon className="size-7" />
        <span className="text-lg font-semibold">{copy.shield}</span>
      </Link>
      <Link href="/swap" className={TILE}>
        <SwitchIcon className="size-7" />
        <span className="text-lg font-semibold">{copy.swap}</span>
      </Link>
    </nav>
  );
}
