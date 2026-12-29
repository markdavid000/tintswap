export const faucetCopy = {
  title: "Faucet",
  intro: "Free test tokens to try TintSwap. Each token refills once a day.",
  mode: "How you get them",
  hidden: "Hidden",
  visible: "Visible",
  hiddenHelp:
    "Tokens arrive in your hidden balance, ready to swap. Only you can see how much you have.",
  visibleHelp: "Tokens show in your wallet app like any other token. You can hide them later.",
  tokens: "Test tokens",
  hiddenTag: ", arrives hidden",
  visibleTag: ", arrives visible",
  amount: (amount: string, symbol: string) => `${amount} ${symbol}`,
  claim: "Claim",
  claimToken: (name: string) => `Claim ${name}`,
  readyIn: (hours: number, minutes: number) =>
    hours > 0 ? `Ready in ${hours}h ${minutes}m` : `Ready in ${minutes}m`,
  loading: "Checking…",
  button: {
    connect: "Connect wallet",
    switchNetwork: "Switch to BNB Chain testnet",
    loading: "Checking your claims…",
    claimAll: (count: number) => (count === 1 ? "Claim 1 token" : `Claim all ${count} tokens`),
    allClaimed: "All claimed. Come back tomorrow",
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
