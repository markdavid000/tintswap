export const portfolioCopy = {
  failed: "Couldn't load your balances.",
  retry: "Try again",
  reveal: "Reveal",
  revealing: "Revealing…",
  hiddenAmount: "Hidden amount",
  noPrice: "No price yet",
  overview: {
    total: "Total value",
    hiddenChip: "Hidden balances",
    hiddenNote: (count: number) =>
      count === 1
        ? "1 hidden balance is not counted until you reveal it."
        : `${count} hidden balances are not counted until you reveal them.`,
    actions: "Quick actions",
    send: "Send",
    receive: "Receive",
    shield: "Shield",
    swap: "Swap",
    topTokens: "Top tokens",
    recentActivity: "Recent activity",
    viewAll: "View all",
    noTokens: "You don't hold any tokens yet.",
    getTokens: "Get free test tokens",
  },
  tokens: {
    label: "Your tokens",
    token: "Token",
    price: "Price",
    visible: "Visible balance",
    hidden: "Hidden balance",
    value: "Value",
    allocation: "Allocation",
    notHeld: (count: number) => `Tokens you don't hold (${count})`,
    noTokens: "You don't hold any tokens yet. Everything we list is below.",
  },
  receive: {
    title: "Receive",
    hint: "Share your address to receive tokens. Only send tokens on BNB Chain testnet.",
    copy: "Copy address",
    copied: "Address copied",
    copyFailed: "Could not copy. Click the copy button again.",
  },
};
