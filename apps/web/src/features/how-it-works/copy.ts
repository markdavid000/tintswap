export const howItWorksCopy = {
  title: "How it works",
  intro: "TintSwap hides your amounts on a public chain. Here is the whole idea in four steps.",
  stepsLabel: "Four steps",
  steps: [
    {
      key: "get",
      title: "Get tokens",
      body: "Claim free test tokens from the faucet, visible or already hidden.",
    },
    {
      key: "shield",
      title: "Shield",
      body: "Turn visible tokens into hidden ones. Only you can see the balance.",
    },
    {
      key: "use",
      title: "Swap or send privately",
      body: "Amounts stay encrypted the whole way, even while the pool prices your swap.",
    },
    {
      key: "unshield",
      title: "Unshield",
      body: "Turn hidden tokens back into normal ones whenever you like.",
    },
  ],
  stepLabel: (step: number) => `Step ${step}`,
  compare: {
    title: "One swap, two views",
    about: "About the two views",
    you: "You see",
    youValue: "250 USDT",
    everyone: "Everyone else sees",
    everyoneValue: "0x9f3c…e1a0",
    caption: "Your browser encrypts the amount. Only you can turn it back into a number.",
  },
  matrix: {
    title: "Who sees what",
    about: "About who sees what",
    caption: "Who can see each piece of information",
    columns: {
      information: "Information",
      you: "You",
      recipient: "Recipient",
      everyone: "Everyone",
    },
    sees: "Can see",
    hidden: "Hidden",
    rows: [
      { key: "balance", label: "Your balance", you: true, recipient: false, everyone: false },
      {
        key: "swap",
        label: "Swap amounts, direction and result",
        you: true,
        recipient: false,
        everyone: false,
      },
      { key: "send", label: "Amount you send", you: true, recipient: true, everyone: false },
      {
        key: "shield",
        label: "Shield and unshield amounts",
        you: true,
        recipient: true,
        everyone: true,
      },
      {
        key: "public",
        label: "Addresses, token pair and time",
        you: true,
        recipient: true,
        everyone: true,
      },
    ],
    note: "No one, including TintSwap, can reveal your balance or your swaps. The pool owner can reveal only the pool's total reserves.",
  },
  learnMore: {
    title: "Learn more",
    topics: {
      flows: { title: "Each step in detail", hint: "What happens inside every action" },
      fhe: { title: "How the hiding works", hint: "Zama's encryption in four points" },
      limits: { title: "Honest limits", hint: "What a public chain still shows" },
      check: {
        title: "Check it yourself",
        hint: "Every swap looks the same, whichever way it goes",
      },
    },
  },
  flowsLead:
    "Every action is a normal BNB Chain transaction you confirm in your wallet. The difference is what goes inside it.",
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
        "The pool takes both encrypted amounts from you (one of them is zero) and reads both prices from TintPrices, refreshed in the same transaction with a batch the TintSwap server signed from Chainlink data feeds.",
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
  trace: {
    lead: "A buy, a sell and a refund leave the same public trace: both tokens go in, both come back, and one amount is a hidden zero.",
    caption: "Public trace of three swaps on the local test network",
    columns: {
      detail: "What anyone can read",
      buy: "USDT to BTC",
      sell: "BTC to USDT",
      refund: "Refund",
    },
    rows: [
      { key: "event", label: "Pool event", buy: "Swapped", sell: "Swapped", refund: "Swapped" },
      {
        key: "in",
        label: "Tokens in",
        buy: "ctUSDT, ctBTC",
        sell: "ctUSDT, ctBTC",
        refund: "ctUSDT, ctBTC",
      },
      {
        key: "out",
        label: "Tokens out",
        buy: "ctUSDT, ctBTC",
        sell: "ctUSDT, ctBTC",
        refund: "ctUSDT, ctBTC",
      },
      {
        key: "amounts",
        label: "Amounts",
        buy: "4 handles",
        sell: "4 handles",
        refund: "4 handles",
      },
      { key: "logs", label: "Log entries", buy: "89", sell: "89", refund: "89" },
      { key: "gas", label: "Gas used", buy: "4,438,880", sell: "4,438,892", refund: "4,438,949" },
    ],
    source: "Where these numbers come from",
    tableTitle: "Three swaps, one trace",
    sourceNote:
      'Numbers from the test "leaves the same public trace for a buy, a sell and a refund" in packages/contracts/test/unit/pool.test.ts, run on the local FHEVM mock. It checks that the three receipts have the same events, topics, token order and transfer count, and gas within 1,000. Gas on BNB Chain testnet is not the same as on the mock, so compare two real swaps yourself.',
    bscscanTitle: "Check on BscScan",
    bscscanSteps: [
      "Open the pool on BscScan and pick two swaps of the same pair.",
      "In Logs, each has one Swapped event with the two tokens in address order.",
      "Each has four ConfidentialTransfer events: both tokens in, both out. Amounts are 32 byte handles.",
      "Nothing in the logs tells you which way it went or whether it filled.",
    ],
    bscscanLink: "Open the pool on BscScan",
  },
  developersLink: "Contract addresses and code",
};

export const howItWorksMeta = {
  title: "How it works · TintSwap",
  description: howItWorksCopy.intro,
};
