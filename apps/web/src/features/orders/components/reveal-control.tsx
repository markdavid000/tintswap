import { Button } from "@/components/ui/button";
import { EyeClosedIcon } from "@/components/ui/icons";
import { ordersCopy } from "../copy";

type Revealable =
  | { status: "none" }
  | { status: "sealed"; reveal: () => void; revealing: boolean }
  | { status: "loading" }
  | { status: "failed"; retry: () => void }
  | { status: "revealed" };

export function RevealControl({ secrets }: { secrets: Revealable }) {
  if (secrets.status === "sealed") {
    return (
      <Button size="chip" variant="soft" disabled={secrets.revealing} onClick={secrets.reveal}>
        <EyeClosedIcon className="size-3.5" />
        {secrets.revealing ? ordersCopy.revealing : ordersCopy.reveal}
      </Button>
    );
  }
  if (secrets.status === "failed") {
    return (
      <Button size="chip" variant="outline" onClick={secrets.retry}>
        {ordersCopy.revealFailed}
      </Button>
    );
  }
  return null;
}
