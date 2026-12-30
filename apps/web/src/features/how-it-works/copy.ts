export const howItWorksCopy = {
  title: "How it works",
  intro:
    "What TintSwap hides, what it cannot hide, and how Zama's encryption keeps your amounts to yourself on a public chain.",
  contents: "On this page",
  sections: {
    overview: "Hidden and public",
    flows: "Step by step",
    table: "Who can see what",
    fhe: "What Zama FHE does",
    limits: "Honest limits",
  },
  overview: {
    lead: "BNB Chain is public: every transaction, address and event is visible to anyone. TintSwap keeps the numbers out of that view.",
    hiddenTitle: "Hidden",
    hidden: [
      "Your hidden token balances",
      "How much you swap and how much you get back",
      "Which way you swap: which token you sold and which you bought",
      "Whether a swap filled or was refunded",
      "How much you send to another wallet",
      "The pool's reserves",
    ],
    publicTitle: "Public",
    public: [
      "That your address used TintSwap, and when",
      "The two tokens of a swap pair",
      "Who sent hidden tokens to whom",
      "Amounts you shield or unshield",
      "Free token claims and their fixed size",
      "The network fee you paid",
    ],
  },
  diagram: {
    title: "Where your amount lives",
    caption:
      "Your amount is encrypted in your browser, stays encrypted on chain while the pool works on it, and is only turned back into a number for you.",
    browser: "Your browser",
    browserNote: "encrypts 250 USDT",
    chain: "BNB Chain",
    chainNote: "computes on ciphertext",
    kms: "Zama KMS",
    kmsNote: "reveals only to you",
    observer: "Anyone watching sees",
    observerValue: "0x9f3c…e1a0",
    you: "You see",
    youValue: "250 USDT",
  },
  flowsLead:
    "Every action below is a normal BNB Chain transaction you confirm in your wallet. The difference is what goes inside it.",
  flows: [
    {
      key: "faucet",
      title: "Get free tokens",
      steps: [
        "The faucet mints a fixed amount of a test token, for example 1,000 USDT.",
        "In hidden mode it wraps those tokens straight into the confidential version and credits your hidden balance.",
        "Each token can be claimed once a day per wallet. A small one time top up of test BNB covers your first fees.",
      ],
      seen: "Public: your address, the token and the fixed drop size. Your hidden balance after the claim is not.",
    },
    {
      key: "shield",
      title: "Shield",
      steps: [
        "You approve the confidential token to take your visible ERC-20 tokens.",
        "The wrapper locks them and mints the same amount as a hidden ERC-7984 balance. BNB goes through WBNB first.",
        "Hidden tokens use 6 decimals, so anything finer is returned to you.",
      ],
      seen: "Public: the amount you shielded, because it starts as a visible ERC-20 transfer.",
    },
    {
      key: "swap",
      title: "Swap",
      steps: [
        "Your browser encrypts four numbers in one input: an amount for each token of the pair and a minimum out for each. The token you sell gets your amount, the other gets zero, so both sides look the same.",
        "The pool takes both encrypted amounts from you (one of them is zero) and reads both prices from Pyth Pro, refreshed in the same transaction.",
        "It works out the quote on encrypted values, minus the 0.3% fee, and checks it against the pool's hidden reserve and your hidden minimum.",
        "If the checks pass you get the other token. If not, your own tokens come back. Either way the pool sends you both tokens, one of them possibly an encrypted zero, so a refund looks exactly like a fill.",
      ],
      seen: "Public: your address, the time and the pair, in address order. Hidden: amounts, direction and whether it filled.",
    },
    {
      key: "send",
      title: "Send",
      steps: [
        "Your browser encrypts the amount for the token and proves it was made by you.",
        "The token moves that amount from your hidden balance to the recipient's hidden balance.",
        "If you ask to send more than you have, zero moves instead of failing, so nobody learns your balance from a failed send.",
      ],
      seen: "Public: your address, the recipient's address and the token. Hidden: the amount, which only you and the recipient can reveal.",
    },
    {
      key: "unshield",
      title: "Unshield",
      steps: [
        "You ask to unshield an encrypted amount. The wrapper burns it from your hidden balance and marks it for public decryption.",
        "Zama's KMS decrypts that one amount and signs the result.",
        "Anyone, usually your browser, submits the signed result. The wrapper checks the KMS signatures on chain and releases the visible tokens to you.",
      ],
      seen: "Public: the amount you unshielded. It has to become a visible number to leave as a normal token.",
    },
  ],
  swapDiagram: {
    title: "One swap, two legs",
    caption:
      "Both tokens always go in and both always come out. The real amount sits on one side and a zero on the other, and nobody outside can tell which.",
    inTitle: "You send",
    outTitle: "You get",
    pool: "Pool",
    poolNote: "quote, check, select",
    legA: "USDT",
    legB: "BTC",
    hidden: "encrypted",
  },
  table: {
    lead: "The same rules for every token on TintSwap.",
    caption: "Who can see each piece of information",
    columns: ["Information", "You", "Recipient", "Everyone else"],
    yes: "Yes",
    no: "No",
    rows: [
      { label: "Your hidden balance", you: true, recipient: false, everyone: false },
      { label: "Swap amount in and out", you: true, recipient: false, everyone: false },
      { label: "Swap direction", you: true, recipient: false, everyone: false },
      { label: "Whether a swap filled", you: true, recipient: false, everyone: false },
      { label: "Send amount", you: true, recipient: true, everyone: false },
      { label: "Pair of tokens in a swap", you: true, recipient: false, everyone: true },
      { label: "Sender and recipient addresses", you: true, recipient: true, everyone: true },
      { label: "Shield and unshield amounts", you: true, recipient: false, everyone: true },
      { label: "Time and network fee", you: true, recipient: true, everyone: true },
    ],
    note: "The pool owner can reveal the pool's total reserves to run it. No one, including TintSwap, can reveal your balance or your swaps.",
  },
  fhe: {
    lead: "Fully homomorphic encryption lets a computer do maths on numbers it cannot read.",
    points: [
      {
        title: "Encrypt before it leaves",
        body: "The Zama SDK encrypts your amount in the browser with the network's public key and attaches a proof that you made it. The chain only ever receives ciphertext.",
      },
      {
        title: "Compute without reading",
        body: "The contracts add, multiply, compare and select on ciphertext through Zama's FHEVM. Branching on hidden values is not possible, so every path costs the same and looks the same.",
      },
      {
        title: "Access lists decide who reveals",
        body: "Every encrypted value has an access list on chain. After each update your token grants access to you, and to nobody else.",
      },
      {
        title: "No single key holder",
        body: "The decryption key is split across Zama's KMS nodes. When you reveal, you sign one permit in your wallet; the KMS checks the access list and re-encrypts the value so only your browser can read it.",
      },
    ],
  },
  limits: {
    lead: "Privacy on a public chain has edges. These are ours.",
    items: [
      {
        title: "Using TintSwap is public",
        body: "Your address calling the pool, the faucet or a hidden token is visible to anyone, with the time.",
      },
      {
        title: "The pair is public",
        body: "A swap shows its two tokens. Direction and amounts are hidden, but the pair narrows what you might be doing.",
      },
      {
        title: "Shield and unshield amounts are public",
        body: "Moving tokens in and out of hidden form is a visible transfer. Shield a round amount and swap later to make it harder to link.",
      },
      {
        title: "Timing can link actions",
        body: "A shield of 500 USDT followed a minute later by an unshield of about 500 USDT tells a story. Leaving time between actions helps.",
      },
      {
        title: "Sends show both addresses",
        body: "The recipient and the sender are public. Only the amount is hidden.",
      },
      {
        title: "Testnet only",
        body: "Everything runs on BNB Chain testnet with test tokens that have no value. The contracts have not been audited.",
      },
    ],
  },
  checkTitle: "Check it yourself",
  checkBody:
    "Open any swap receipt on BscScan. You will see the Swapped event with your address and the two tokens, and ConfidentialTransfer events whose amounts are 32 byte handles, not numbers.",
  developersLink: "Contract addresses and code",
};

export const howItWorksMeta = {
  title: "How it works · TintSwap",
  description: howItWorksCopy.intro,
};
