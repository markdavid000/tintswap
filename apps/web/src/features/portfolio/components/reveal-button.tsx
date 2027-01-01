import { Button } from "@/components/ui/button";
import { portfolioCopy } from "../copy";
import type { RevealControl } from "../hooks/use-holdings";

export function RevealButton({ sealed }: { sealed: RevealControl }) {
  return (
    <Button size="chip" variant="soft" disabled={sealed.revealing} onClick={sealed.reveal}>
      {sealed.revealing ? portfolioCopy.revealing : portfolioCopy.reveal}
    </Button>
  );
}
