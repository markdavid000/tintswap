export const startCopy = {
  title: "Try TintSwap in 60 seconds",
  intro: "Four steps on BNB Chain testnet. Free test tokens, no real money.",
  stepsLabel: "Quick start steps",
  stepLabel: (step: number) => `Step ${step}`,
  wallet: {
    title: "Get a wallet",
    body: "Use a test account made in this browser, or MetaMask on BNB Chain testnet.",
    guest: "Try without a wallet",
    connect: "Connect a wallet",
    switchNetwork: "Switch to BNB Chain testnet",
    checking: "Checking your wallet",
    connected: (who: string) => `Connected as ${who}`,
  },
  faucet: {
    title: "Get free hidden tokens",
    body: "Claim test tokens that arrive already hidden.",
    action: "Open the faucet",
  },
  swap: {
    title: "Swap privately",
    body: "Swap, then reveal your new balance. Only you can see it.",
    action: "Open swap",
  },
  privacy: {
    title: "See what others see",
    body: "Your view next to what anyone reading the chain gets.",
    action: "Compare views",
  },
  more: "Go deeper",
  howItWorks: "How it works",
  developers: "Developers",
};

export const startMeta = {
  title: "Try TintSwap in 60 seconds · TintSwap",
  description: startCopy.intro,
};
