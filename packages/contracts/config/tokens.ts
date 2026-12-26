type PriceSource =
  | { kind: "fixed"; usd: string }
  | { kind: "chainlink"; feed: keyof ChainlinkFeeds; maxAge: bigint }
  | { kind: "pyth"; priceId: `0x${string}`; maxAge: bigint; fallbackUsd: string };

export type ChainlinkFeeds = {
  BNB: `0x${string}`;
  BTC: `0x${string}`;
  ETH: `0x${string}`;
  XAU: `0x${string}`;
};

export type TokenConfig = {
  key: string;
  display: string;
  origin: "test" | "zama-usdc" | "wbnb";
  name: string;
  symbol: string;
  decimals: number;
  confidentialName: string;
  confidentialSymbol: string;
  drop: string | null;
  seed: string;
  price: PriceSource;
};

const HOUR = 3600n;
const STOCK_MAX_AGE = 4n * 24n * HOUR;

function stock(
  key: string,
  display: string,
  company: string,
  priceId: `0x${string}`,
  fallbackUsd: string,
  kind = "Stock"
): TokenConfig {
  return {
    key,
    display,
    origin: "test",
    name: `Test ${company} ${kind}`,
    symbol: `t${key}`,
    decimals: 18,
    confidentialName: `Confidential Test ${company} ${kind}`,
    confidentialSymbol: `ct${key}`,
    drop: "10",
    seed: "20000",
    price: { kind: "pyth", priceId, maxAge: STOCK_MAX_AGE, fallbackUsd },
  };
}

export const TOKENS: TokenConfig[] = [
  {
    key: "USDT",
    display: "USDT",
    origin: "test",
    name: "Test Tether USD",
    symbol: "tUSDT",
    decimals: 6,
    confidentialName: "Confidential Test USDT",
    confidentialSymbol: "ctUSDT",
    drop: "1000",
    seed: "10000000",
    price: { kind: "fixed", usd: "1" },
  },
  {
    key: "USDC",
    display: "USDC",
    origin: "zama-usdc",
    name: "USDC Mock",
    symbol: "USDCMock",
    decimals: 6,
    confidentialName: "Confidential USDC Mock",
    confidentialSymbol: "cUSDCMock",
    drop: "1000",
    seed: "10000000",
    price: { kind: "fixed", usd: "1" },
  },
  {
    key: "BTC",
    display: "Bitcoin",
    origin: "test",
    name: "Test Bitcoin",
    symbol: "tBTC",
    decimals: 8,
    confidentialName: "Confidential Test BTC",
    confidentialSymbol: "ctBTC",
    drop: "0.05",
    seed: "200",
    price: { kind: "chainlink", feed: "BTC", maxAge: 2n * 24n * HOUR },
  },
  {
    key: "ETH",
    display: "Ether",
    origin: "test",
    name: "Test Ether",
    symbol: "tETH",
    decimals: 18,
    confidentialName: "Confidential Test ETH",
    confidentialSymbol: "ctETH",
    drop: "1",
    seed: "5000",
    price: { kind: "chainlink", feed: "ETH", maxAge: 2n * 24n * HOUR },
  },
  {
    key: "BNB",
    display: "BNB",
    origin: "wbnb",
    name: "Wrapped BNB",
    symbol: "WBNB",
    decimals: 18,
    confidentialName: "Confidential WBNB",
    confidentialSymbol: "cWBNB",
    drop: null,
    seed: "0",
    price: { kind: "chainlink", feed: "BNB", maxAge: 2n * HOUR },
  },
  {
    key: "XAU",
    display: "Gold",
    origin: "test",
    name: "Test Gold",
    symbol: "tXAU",
    decimals: 18,
    confidentialName: "Confidential Test Gold",
    confidentialSymbol: "ctXAU",
    drop: "1",
    seed: "3000",
    price: { kind: "chainlink", feed: "XAU", maxAge: 2n * HOUR },
  },
  stock(
    "AAPL",
    "Apple",
    "Apple",
    "0x49f6b65cb1de6b10eaf75e7c03ca029c306d0357e91b5311b175084a5ad55688",
    "250"
  ),
  stock(
    "TSLA",
    "Tesla",
    "Tesla",
    "0x16dad506d7db8da01c87581c87ca897a012a153557d4d578c3b9c9e1bc0632f1",
    "400"
  ),
  stock(
    "NVDA",
    "Nvidia",
    "Nvidia",
    "0xb1073854ed24cbc755dc527418f52b7d271f6cc967bbf8d8129112b18860a593",
    "180"
  ),
  stock(
    "MSFT",
    "Microsoft",
    "Microsoft",
    "0xd0ca23c1cc005e004ccf1db5bf76aeb6a49218f43dac3d4b275e92de12ded4d1",
    "480"
  ),
  stock(
    "AMZN",
    "Amazon",
    "Amazon",
    "0xb5d0e0fa58a1f8b81498ae670ce93c872d14434b72c364885d4fa1b257cbb07a",
    "230"
  ),
  stock(
    "GOOGL",
    "Alphabet",
    "Alphabet",
    "0x5a48c03e9b9cb337801073ed9d166817473697efff0d138874e0f6a33d6d5aa6",
    "300"
  ),
  stock(
    "META",
    "Meta",
    "Meta",
    "0x78a3e3b8e676a8f73c439f5d749737034b139bbbe899ba5775216fba596607fe",
    "650"
  ),
  stock(
    "COIN",
    "Coinbase",
    "Coinbase",
    "0xfee33f2a978bf32dd6b662b65ba8083c6773b494f8401194ec1870c640860245",
    "260"
  ),
  stock(
    "NFLX",
    "Netflix",
    "Netflix",
    "0x8376cfd7ca8bcdf372ced05307b24dced1f15b1afafdeff715664598f15a3dd2",
    "95"
  ),
  stock(
    "SPY",
    "S&P 500 fund",
    "S&P 500",
    "0x19e09bb805456ada3979a7d1cbb4b6d63babc3a0f8e8a9509f68afa5c4c11cd5",
    "680",
    "Fund"
  ),
  stock(
    "QQQ",
    "Nasdaq 100 fund",
    "Nasdaq 100",
    "0x9695e2b96ea7b3859da9ed25b7a46a920a776e2fdae19a7bcfdf2b219230452d",
    "610",
    "Fund"
  ),
];

export const FAUCET = {
  cooldown: 24n * HOUR,
  feeDrip: { amount: "0.005", dailyCap: "0.25", maxRecipientBalance: "0.002" },
};

export const POOL_FEE_BPS = 30;
