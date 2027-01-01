interface SnippetAddresses {
  pool: string;
  prices: string;
  faucet: string;
  hiddenUsdt: string;
  hiddenBtc: string;
  usdt: string;
}

export const developersCopy = {
  title: "Developers",
  intro:
    "Everything you need to build on TintSwap: contract addresses on BNB Chain testnet, every token, and the calls behind a hidden swap.",
  network: (chainId: number) => `BNB Smart Chain testnet · chain id ${chainId}`,
  repo: "View the code on GitHub",
  contents: "On this page",
  nav: {
    contracts: "Contracts",
    tokens: "Tokens",
    integrate: "Integrate",
    reference: "Prices and ABIs",
  },
  about: (section: string) => `About ${section}`,
  contractsTitle: "Contracts",
  contractsLead: "Every contract is a UUPS proxy, so these addresses never change across upgrades.",
  contracts: {
    pool: {
      name: "TintSwapPool",
      description: "Swaps hidden tokens at oracle prices with encrypted amounts and direction.",
    },
    prices: {
      name: "TintPrices",
      description: "Verifies Pyth Pro updates on chain and serves one price per token.",
    },
    faucet: {
      name: "TintFaucet",
      description: "Hands out test tokens, visible or already hidden, once a day per token.",
    },
    bnbShield: {
      name: "BnbShield",
      description: "Turns native test BNB into hidden BNB in one call through WBNB.",
    },
    bnbPool: {
      name: "TintSwapPool for BNB Chain tokens",
      description:
        "The same pool contract, deployed again for BNB Chain's official test tokens only. A pair across the two pools reverts TokenNotListed.",
    },
  },
  copyAddress: (name: string) => `Copy ${name} address`,
  copied: "Address copied",
  copyFailed: "Could not copy. Click the copy button again.",
  openExplorer: (name: string) => `Open ${name} on BscScan`,
  explorer: "BscScan",
  tokensTitle: "Tokens",
  tokensLead:
    "Each token has a visible ERC-20 and a hidden ERC-7984 wrapper with 6 decimals. The pool trades the hidden ones.",
  tokensCaption: "Visible and hidden address of every TintSwap token",
  officialLead:
    "BNB Chain's official BSC testnet tokens from its faucet, each with a hidden ERC-7984 wrapper with 6 decimals. They swap only with each other, in the BNB Chain pool.",
  noSupply: "No supply yet",
  tokenSets: "Token list",
  tintswapSet: "TintSwap",
  officialSet: "BNB Chain",
  officialCaption: "Official BNB Chain test token and its hidden wrapper",
  tokenColumns: {
    token: "Token",
    addresses: "Addresses",
    visible: "ERC-20",
    hidden: "ERC-7984",
    price: "Price",
  },
  visibleLabel: (symbol: string) => `${symbol} visible`,
  hiddenLabel: (symbol: string) => `${symbol} hidden`,
  fixedPrice: (usd: string) => `Fixed $${usd}`,
  pythPrice: (feed: number) => `Pyth Pro #${feed}`,
  integrateTitle: "Integrate",
  integrateLead:
    "The web app uses the Zama React SDK 3.10 with wagmi and viem. These are the same calls, trimmed down.",
  snippets: {
    balance: {
      title: "Read a hidden balance",
      body: "Sign one permit for the tokens you want to read, then read the balance. The SDK fetches the ciphertext handle and asks Zama's KMS to re-encrypt it for your browser.",
      code: (
        a: SnippetAddresses
      ) => `import { ZamaProvider, useConfidentialBalance, useGrantPermit } from "@zama-fhe/react-sdk";
import { createConfig } from "@zama-fhe/react-sdk/wagmi";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import { web } from "@zama-fhe/sdk/web";

const zamaConfig = createConfig({
  chains: [bscTestnet],
  wagmiConfig,
  relayers: { [bscTestnet.id]: web() },
});

const HIDDEN_USDT = "${a.hiddenUsdt}";

function HiddenUsdt({ account }: { account: \`0x\${string}\` }) {
  const { mutateAsync: grantPermit } = useGrantPermit();
  const balance = useConfidentialBalance({ address: HIDDEN_USDT, account });
  return balance.data === undefined
    ? <button onClick={() => grantPermit([HIDDEN_USDT])}>Reveal</button>
    : <span>{formatUnits(balance.data, 6)} USDT</span>;
}`,
    },
    swap: {
      title: "Swap",
      body: "Order the pair by address, put the amount on the side you sell and zero on the other, encrypt all four values in one input for the pool, and attach fresh Pyth Pro updates with their fee. The pool needs to be an operator on both hidden tokens first.",
      code: (
        a: SnippetAddresses
      ) => `import { tintPricesAbi, tintSwapPoolAbi, confidentialTokenAbi } from "@tintswap/contracts";

const POOL = "${a.pool}";
const PRICES = "${a.prices}";
const sell = "${a.hiddenUsdt}";
const buy = "${a.hiddenBtc}";

const until = Math.floor(Date.now() / 1000) + 365 * 86_400;
for (const token of [sell, buy]) {
  await writeContract({ address: token, abi: confidentialTokenAbi, functionName: "setOperator", args: [POOL, until] });
}

const sellFirst = BigInt(sell) < BigInt(buy);
const [tokenA, tokenB] = sellFirst ? [sell, buy] : [buy, sell];
const values = sellFirst ? [amount, 0n, 0n, minOut] : [0n, amount, minOut, 0n];
const { encryptedValues, inputProof } = await encrypt({
  values: values.map((value) => ({ type: "euint64", value })),
  contractAddress: POOL,
  userAddress: account,
});
const [amountA, amountB, minOutA, minOutB] = encryptedValues;

const fee = await readContract({ address: PRICES, abi: tintPricesAbi, functionName: "pythUpdateFee", args: [updates] });
await writeContract({
  address: POOL,
  abi: tintSwapPoolAbi,
  functionName: "swap",
  args: [{ tokenA, tokenB, deadline, amountA, amountB, minOutA, minOutB }, inputProof, updates],
  value: fee,
});`,
    },
    faucet: {
      title: "Faucet",
      body: "Claim one token, or up to 20 at once. Pass true to receive them already hidden.",
      code: (a: SnippetAddresses) => `import { tintFaucetAbi } from "@tintswap/contracts";

const FAUCET = "${a.faucet}";

await writeContract({ address: FAUCET, abi: tintFaucetAbi, functionName: "claimConfidential", args: ["${a.usdt}"] });

await writeContract({ address: FAUCET, abi: tintFaucetAbi, functionName: "claimMany", args: [tokens, true] });

const nextAt = await readContract({ address: FAUCET, abi: tintFaucetAbi, functionName: "nextClaimAt", args: [account, "${a.usdt}"] });`,
    },
  },
  snippetTabs: "Example",
  snippetTabLabels: { balance: "Balance", swap: "Swap", faucet: "Faucet" },
  language: "TypeScript",
  copyCode: (title: string) => `Copy ${title} code`,
  codeCopied: "Code copied",
  pricesTitle: "Price feed",
  pricesBody: (maxAge: string, feeBps: number) =>
    `Crypto, metals, currencies and stocks are priced by Pyth Pro. Every swap carries signed Pyth Pro updates in the same transaction; TintPrices verifies them on chain and refuses prices older than ${maxAge} seconds. USDT and USDC are fixed at $1. The pool fee is ${feeBps / 100}%.`,
  pricesLink: "Pyth Pro documentation",
  packageTitle: "ABIs and addresses",
  packageBody:
    "The @tintswap/contracts workspace package exports every ABI, the token table and the checked deployment record (bscTestnetDeployment).",
};

export const developersMeta = {
  title: "Developers · TintSwap",
  description: developersCopy.intro,
};
