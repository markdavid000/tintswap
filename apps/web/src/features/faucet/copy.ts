export const faucetCopy = {
  title: "Faucet",
  intro: "Free test tokens to try TintSwap. Each token refills once a day.",
  mode: "How you get them",
  hidden: "Hidden",
  visible: "Visible",
  modeAbout: "About hidden and visible tokens",
  hiddenHelp:
    "Tokens arrive in your hidden balance, ready to swap. Only you can see how much you have.",
  visibleHelp: "Tokens show in your wallet app like any other token. You can hide them later.",
  tokens: "Test tokens",
  hiddenTag: ", arrives hidden",
  visibleTag: ", arrives visible",
  perDay: (amount: string, symbol: string) => `${amount} ${symbol} a day`,
  pick: (name: string) => `Pick ${name}`,
  selectAll: (count: number) => (count === 1 ? "Select the ready token" : `Select all ${count}`),
  allClaimed: "All claimed. Come back tomorrow",
  selection: "Your selection",
  selected: (count: number) => (count === 1 ? "1 token selected" : `${count} tokens selected`),
  clear: "Clear all",
  readyIn: (hours: number, minutes: number) =>
    hours > 0 ? `Ready in ${hours}h ${minutes}m` : `Ready in ${minutes}m`,
  loading: "Checking…",
  bar: {
    connect: "Connect wallet",
    switchNetwork: "Switch to BNB Chain testnet",
    claim: (count: number) => (count === 1 ? "Claim 1 token" : `Claim ${count} tokens`),
  },
  claiming: "Claiming…",
  claimed: "Tokens claimed",
  claimedHidden: "Tokens claimed. Only you can see how much you have.",
  fee: {
    offerTitle: "Need test BNB for fees?",
    offerBody: (amount: string) =>
      `Every action costs a tiny fee in test BNB. Get ${amount} test BNB once, free with nothing to confirm, enough for dozens of actions.`,
    offerButton: (amount: string) => `Get ${amount} test BNB`,
    needsTitle: "You need a little test BNB",
    needsBody:
      "Every action costs a tiny fee in test BNB. Your wallet has none left and has already had its free top-up. Get more from the official BNB Chain faucet, then come back.",
    unavailableTitle: "Test BNB is out for today",
    unavailableBody:
      "We can't send test BNB right now. Get some from the official BNB Chain faucet.",
    official: "Open the BNB Chain faucet",
    sending: "Sending test BNB…",
    sent: "Test BNB is in your wallet",
  },
  confirmInWallet: "Confirm in your wallet",
};
