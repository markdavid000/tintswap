export type VisibilityRow =
  | "balance"
  | "swapAmounts"
  | "swapDirection"
  | "swapTokens"
  | "sendAmount"
  | "sendWho"
  | "shieldAmount"
  | "claims";

export type Viewer = "you" | "recipient" | "everyone" | "shared";

export const VIEWERS: readonly Viewer[] = ["you", "recipient", "everyone", "shared"];

const PUBLIC = { you: true, recipient: true, everyone: true, shared: true } as const;
const OWN = { you: true, recipient: false, everyone: false, shared: true } as const;

export const VISIBILITY: readonly { row: VisibilityRow; sees: Record<Viewer, boolean> }[] = [
  { row: "balance", sees: OWN },
  { row: "swapAmounts", sees: OWN },
  { row: "swapDirection", sees: OWN },
  { row: "sendAmount", sees: { you: true, recipient: true, everyone: false, shared: true } },
  { row: "swapTokens", sees: PUBLIC },
  { row: "sendWho", sees: PUBLIC },
  { row: "shieldAmount", sees: PUBLIC },
  { row: "claims", sees: PUBLIC },
];
