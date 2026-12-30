export const errorCopy = {
  cancelled: "Cancelled",
  noWallet: "Connect a wallet first",
  wrongNetwork: "Switch your wallet to BNB Chain testnet",
  needsBnb: "You need a little test BNB to pay the fee",
  networkBusy: "The network is busy. Try again in a moment",
  mayStillLand: "Still going through. Check back in a minute",
  generic: "Something went wrong. Try again",
  feeDripUnavailable:
    "We can't send test BNB right now. Get some from the official BNB Chain faucet",
  stillWorking: (working: string) => `${working} The network is busy, hang on.`,
  tryAgain: "Try again",
  refusals: {
    ClaimTooSoon: "You already claimed this token today. Come back when it says ready.",
    FeeDripAlreadyUsed: "You already used your free fee top-up.",
    FeeDripBalanceTooHigh: "You already have enough test BNB for fees.",
    FeeDripEmpty: "We can't send test BNB right now. Get some from the official BNB Chain faucet.",
    FeeDripDailyCapReached:
      "We can't send test BNB right now. Get some from the official BNB Chain faucet.",
    EnforcedPause: "The faucet is paused for a moment. Try again later.",
    TokenNotListed: "This token isn't in the faucet.",
  } as Record<string, string>,
};

export const revealCopy = {
  working: "Getting your balances ready…",
  confirmInWallet: "Confirm twice in your wallet. It's free and lasts a year",
  done: "Your balances are ready",
  hiding: "Hiding your balances…",
  hidden: "Your balances are hidden again",
};
