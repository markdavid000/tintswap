export const activityCopy = {
  title: "Activity",
  intro: "Everything this wallet did on TintSwap. Hidden amounts stay hidden, even here.",
  filterLabel: "Show",
  filters: {
    all: "All",
    swap: "Swaps",
    send: "Sends",
    shield: "Shields",
    claim: "Free tokens",
  },
  today: "Today",
  yesterday: "Yesterday",
  connectTitle: "Connect a wallet to see its activity",
  connect: "Connect wallet",
  switchNetwork: "Switch to BNB Chain testnet",
  noneOfKind: "Nothing of this kind yet.",
  count: (count: number) => (count === 1 ? "1 entry" : `${count} entries`),
};
