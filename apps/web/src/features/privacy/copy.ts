export const privacyCopy = {
  title: "What others see",
  intro: "Your amounts stay hidden on a public network. Compare what you see with what others see.",
  connectTitle: "Connect a wallet to compare",
  connect: "Connect wallet",
  switchNetwork: "Switch to BNB Chain testnet",
  tabsLabel: "Choose what to compare",
  tabs: { balances: "Balances", activity: "Activity", who: "Who sees" },
  balances: {
    token: "Token",
    you: "You see",
    everyone: "Everyone else sees",
    reveal: "Reveal",
    revealing: "Revealing…",
    retry: "Try again",
    failed: "Couldn't load your balances.",
    codeLabel: (symbol: string) => `Everyone else sees an unreadable code for your ${symbol}`,
    about: "About what everyone else sees",
    note: "Everyone else sees only a scrambled code. Only you can turn it back into a number.",
    empty: "You don't hold any hidden tokens yet.",
  },
  activity: {
    action: "What you did",
    everyone: "Everyone else sees",
    about: "About what everyone else sees",
    note: "Anyone can look up these actions for your wallet. The hidden parts stay hidden.",
    publicNote:
      "Shield and unshield amounts are public, because that step moves tokens in or out of view.",
    amountsHidden: "Amounts hidden",
    amountHidden: "Amount hidden",
    balanceHidden: "Balance hidden",
    fixedAmounts: "Fixed free amounts",
    hiddenLabel: (what: string) => `Hidden: ${what}`,
    publicLabel: (what: string) => `Public: ${what}`,
    sentTo: (to: string) => `To ${to}`,
    asked: (amount: string, symbol: string) => `Asked about ${amount} ${symbol}`,
    seeAll: "See all activity",
  },
  who: {
    heading: "Who can see what",
    about: "About sharing",
    note: "Shared means people you let see your balances. They can look, but never move your tokens.",
    what: "What",
    columns: { you: "You", shared: "Shared", everyone: "Everyone" },
    sees: "Can see",
    hidden: "Can't see",
    more: (what: string) => `More about ${what}`,
    rows: {
      balance: {
        label: "Your balances",
        detail: "Everyone else sees a scrambled code instead.",
      },
      swap: {
        label: "Swap amounts",
        detail: "Which token you gave stays hidden too. Everyone sees the two tokens and when.",
      },
      send: {
        label: "Send amounts",
        detail: "The person you send to sees it too.",
      },
      limit: {
        label: "Limit orders",
        detail:
          "Price and amount stay hidden. Everyone sees the two tokens and each check, never whether it filled.",
      },
      plan: {
        label: "Scheduled buys",
        detail:
          "Amounts and budget stay hidden. Everyone sees the two tokens and when each buy runs.",
      },
      tokens: {
        label: "Tokens and times",
        detail: "Which tokens you use, when, and who you send to.",
      },
      shield: {
        label: "Shield amounts",
        detail:
          "Shield and unshield amounts are public, because that step moves tokens in or out of view.",
      },
      proof: {
        label: "Balance proofs",
        detail: "The amount asked and the yes or no are public. Your balance never is.",
      },
      claims: {
        label: "Free token claims",
        detail: "Everyone gets the same fixed amounts.",
      },
    },
    manage: "Manage sharing",
  },
};
