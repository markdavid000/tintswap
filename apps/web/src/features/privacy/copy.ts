export const privacyCopy = {
  title: "What others see",
  intro:
    "Your balances and swap amounts are hidden on a public network. Here is exactly what you see, and what everyone else sees.",
  connectTitle: "Connect a wallet to see what others see",
  connect: "Connect wallet",
  switchNetwork: "Switch to BNB Chain testnet",
  balances: {
    title: "Your balances, side by side",
    token: "Token",
    you: "You see",
    everyone: "Everyone else sees",
    reveal: "Reveal",
    revealing: "Revealing…",
    retry: "Try again",
    failed: "Couldn't load your balances.",
    codeLabel: (symbol: string) => `Everyone else sees an unreadable code for your ${symbol}`,
    codeHelp: "Anyone can look this up. Nobody can turn it back into your balance but you.",
    empty: "You don't hold any hidden tokens yet.",
  },
  record: {
    title: "Your public record",
    intro:
      "What anyone can look up about this wallet: which tokens, when, and a receipt. Shield and unshield amounts are public, because tokens move in or out of view in that step.",
    swap: "Both amounts hidden",
    send: (to: string) => `Amount hidden, sent to ${to}`,
    shield: (amount: string, symbol: string) => `${amount} ${symbol}, public`,
    claim: (tokens: string) => `${tokens}, fixed public amounts`,
    bnb: (amount: string) => `${amount} tBNB, public`,
    proof: (amount: string, symbol: string) =>
      `Asked if it holds at least ${amount} ${symbol}, balance hidden`,
    seeAll: "See all activity",
  },
  table: {
    title: "Who can see what",
    caption:
      "Who can see each part of what you do on TintSwap. People you share with can see only while their access lasts, and can never move your tokens.",
    what: "What",
    columns: {
      you: "You",
      recipient: "The person you send to",
      everyone: "Everyone else",
      shared: "People you share with",
    },
    sees: "Can see",
    hidden: "Can't see",
    rows: {
      balance: "Your hidden balances",
      swapAmounts: "How much you swap",
      swapDirection: "Which token you gave and which you got",
      swapTokens: "The two tokens in a swap, and when",
      sendAmount: "How much you send",
      sendWho: "Who you send to, and when",
      shieldAmount: "How much you shield or unshield",
      claims: "Free tokens you claim",
    },
    manage: "Manage sharing",
  },
};
