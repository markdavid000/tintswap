import { WalletCheckingLabel } from "@/components/shared/wallet-checking";
import { Button, ButtonLink } from "@/components/ui/button";
import { ACTIVE_BUTTONS, type FormButton } from "../lib/form-button";
import { ordersCopy } from "../copy";

function buttonText(button: FormButton, go: string) {
  const copy = ordersCopy.button;
  switch (button.kind) {
    case "select-token":
      return copy.selectToken;
    case "same-token":
      return copy.sameToken;
    case "enter-amount":
      return copy.enterAmount;
    case "enter-price":
      return copy.enterPrice;
    case "enter-runs":
      return copy.enterRuns;
    case "get-tokens":
      return copy.getTokens(button.token.symbol);
    case "checking-wallet":
      return <WalletCheckingLabel />;
    case "connect":
      return copy.connect;
    case "switch":
      return copy.switchNetwork;
    case "reveal":
      return button.revealing ? copy.revealing : copy.reveal;
    case "checking-balance":
      return copy.checkingBalance;
    case "balance-failed":
      return copy.balanceFailed;
    case "not-enough":
      return copy.notEnough(button.token.symbol);
    case "full":
      return copy.full;
    case "go":
      return go;
  }
}

interface FormActionProps {
  button: FormButton;
  go: string;
  working: boolean;
  workingLabel: string;
  onPress: () => void;
}

export function FormAction({ button, go, working, workingLabel, onPress }: FormActionProps) {
  if (button.kind === "get-tokens") {
    return (
      <ButtonLink href="/faucet" size="main" className="mt-2">
        {buttonText(button, go)}
      </ButtonLink>
    );
  }
  return (
    <Button
      size="main"
      className="mt-2"
      disabled={
        working ||
        !ACTIVE_BUTTONS.has(button.kind) ||
        (button.kind === "reveal" && button.revealing)
      }
      onClick={onPress}
    >
      {working ? workingLabel : buttonText(button, go)}
    </Button>
  );
}
