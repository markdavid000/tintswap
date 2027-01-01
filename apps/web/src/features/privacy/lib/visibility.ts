export type VisibilityRow =
  "balance" | "swap" | "send" | "limit" | "plan" | "tokens" | "shield" | "proof" | "claims";

export type Viewer = "you" | "shared" | "everyone";

export const VIEWERS: readonly Viewer[] = ["you", "shared", "everyone"];

const PUBLIC = { you: true, shared: true, everyone: true } as const;
const OWN = { you: true, shared: true, everyone: false } as const;

export const VISIBILITY: readonly { row: VisibilityRow; sees: Record<Viewer, boolean> }[] = [
  { row: "balance", sees: OWN },
  { row: "swap", sees: OWN },
  { row: "send", sees: OWN },
  { row: "limit", sees: OWN },
  { row: "plan", sees: OWN },
  { row: "tokens", sees: PUBLIC },
  { row: "shield", sees: PUBLIC },
  { row: "proof", sees: PUBLIC },
  { row: "claims", sees: PUBLIC },
];
