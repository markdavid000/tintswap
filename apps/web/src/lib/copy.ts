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
    BalanceNotShared: "Your balance changed while you were confirming. Try again.",
    TooManyPending: "Lots of proofs are waiting to be checked. Try again in a few minutes.",
    SameToken: "Pick two different tokens.",
    TooManyActive: "You already have 3 running. Close one to start another.",
    TooManyInTotal: "Too many are running on TintSwap right now. Try again later.",
    UpdateFeeTooLow: "Prices moved while you confirmed. Try again.",
    ExpiryOutOfRange: "Pick an end within the next 7 days.",
    OrderNotOpen: "This order is already closed.",
    OrderExpired: "This order has ended. Close it to get your tokens back.",
    NotOrderOwner: "Only the wallet that placed this order can close it before it ends.",
    IntervalTooShort: "Runs must be at least an hour apart.",
    EndInPast: "Pick an end date in the future.",
    PlanNotActive: "This plan is already stopped.",
    RunNotDue: "The next buy isn't due yet.",
    PlanEnded: "This plan has ended. Stop it to get the rest back.",
    NotPlanOwner: "Only the wallet that set up this plan can stop it before it ends.",
  } as Record<string, string>,
  retryable: {
    StalePrice: "Prices moved on while you were confirming. Try again.",
  } as Partial<Record<string, string>>,
  sharingRefusals: {
    DELEGATION_SELF_NOT_ALLOWED: "You can't share with your own wallet.",
    DELEGATION_COOLDOWN: "That access just changed. Wait a few seconds and try again.",
    DELEGATION_NOT_FOUND: "There's no active sharing between these wallets.",
    DELEGATION_EXPIRED: "This access has ended. Ask them to share again.",
    DELEGATION_EXPIRATION_TOO_SOON: "Pick an end date at least one hour away.",
    DELEGATION_EXPIRY_UNCHANGED: "This wallet already has access until that date.",
    DELEGATION_DELEGATE_EQUALS_CONTRACT:
      "You can't share with that address. Check it and try again.",
    DELEGATION_DELEGATE_CANNOT_BE_WILDCARD:
      "You can't share with that address. Check it and try again.",
    NOT_ENTITLED: "This wallet hasn't shared its balances with you.",
  } as Partial<Record<string, string>>,
};

export const revealCopy = {
  working: "Getting your balances ready…",
  confirmInWallet: "Confirm twice in your wallet. It's free and lasts a year",
  done: "Your balances are ready",
  hiding: "Hiding your balances…",
  hidden: "Your balances are hidden again",
};
