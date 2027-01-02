type Address = `0x${string}`;

export type Market = "crypto" | "metals" | "forex" | "nyse";

type SignedPrice = {
  kind: "signed";
  feedId: number;
  pair: string;
  chainlink: Address;
  spreadBps: number;
  maxSourceAge: number;
  maxMoveBps: number;
  market: Market;
};

export type PriceSource = { kind: "fixed"; usd: string } | SignedPrice;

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

export type OfficialTokenConfig = {
  key: string;
  display: string;
  origin: "official";
  address: Address;
  name: string;
  symbol: string;
  decimals: number;
  confidentialName: string;
  confidentialSymbol: string;
  price: PriceSource;
};

export const SIGNED_MAX_AGE = 60n;

function feed(
  feedId: number,
  pair: string,
  chainlink: Address,
  market: Market,
  spreadBps: number,
  maxSourceAge: number
): SignedPrice {
  const maxMoveBps = market === "crypto" ? 300 : market === "nyse" ? 1000 : 200;
  return { kind: "signed", feedId, pair, chainlink, spreadBps, maxSourceAge, maxMoveBps, market };
}

const FEEDS = {
  BTC: feed(1, "BTC / USD", "0x264990fbd0A4796A3E3d8E37C4d5F87a3aCa5Ebf", "crypto", 10, 180),
  ETH: feed(2, "ETH / USD", "0x9ef1B8c0E4F7dc8bF5719Ea496883DC6401d5b2e", "crypto", 10, 180),
  BNB: feed(15, "BNB / USD", "0x0567F2323251f0Aab15c8dFb1967E4e8A7D42aeE", "crypto", 10, 180),
  XAU: feed(346, "XAU / USD", "0x86896fEB19D8A607c3b11f2aF50A0f239Bd71CD0", "metals", 20, 1200),
  SOL: feed(6, "SOL / USD", "0x0E8a53DD9c13589df6382F13dA6B3Ec8F919B323", "crypto", 20, 1200),
  XRP: feed(14, "XRP / USD", "0x93A67D414896A280bF8FFB3b389fE3686E014fda", "crypto", 20, 1200),
  DOGE: feed(13, "DOGE / USD", "0x3AB0A0d137D4F946fBB19eecc6e92E64660231C8", "crypto", 20, 180),
  XAG: feed(345, "XAG / USD", "0x817326922c909b16944817c207562B25C4dF16aD", "metals", 20, 1200),
  EUR: feed(327, "EUR / USD", "0x0bf79F617988C472DcA68ff41eFe1338955b9A80", "forex", 20, 1200),
  TSLA: feed(1435, "TSLA / USD", "0xEEA2ae9c074E87596A85ABE698B2Afebc9B57893", "nyse", 50, 90000),
  SPY: feed(1472, "SPY / USD", "0xb24D1DeE5F9a3f761D286B56d2bC44CE1D02DF7e", "nyse", 50, 90000),
  QQQ: feed(1363, "QQQ / USD", "0x9A41B56b2c24683E2f23BdE15c14BC7c4a58c3c4", "nyse", 50, 90000),
  USDT: feed(8, "USDT / USD", "0xB97Ad0E74fa7d920791E90258A6E2085088b4320", "crypto", 10, 1800),
  USDC: feed(7, "USDC / USD", "0x51597f405303C4377E36123cBc172b13269EA163", "crypto", 10, 1800),
  DAI: feed(202, "DAI / USD", "0x132d3C0B1D2cEa0BC552588063bdBb210FDeecfA", "crypto", 10, 1800),
} as const;

function stock(
  key: string,
  display: string,
  company: string,
  price: SignedPrice,
  kind = "Stock"
): TokenConfig {
  return {
    key,
    display,
    origin: "test",
    name: `TintSwap ${company} ${kind}`,
    symbol: `t${key}`,
    decimals: 18,
    confidentialName: `Confidential TintSwap ${company} ${kind}`,
    confidentialSymbol: `ct${key}`,
    drop: "10",
    seed: "20000",
    price,
  };
}

export const TOKENS: TokenConfig[] = [
  {
    key: "USDT",
    display: "USDT",
    origin: "test",
    name: "TintSwap Tether USD",
    symbol: "tUSDT",
    decimals: 6,
    confidentialName: "Confidential TintSwap USDT",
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
    name: "TintSwap Bitcoin",
    symbol: "tBTC",
    decimals: 8,
    confidentialName: "Confidential TintSwap BTC",
    confidentialSymbol: "ctBTC",
    drop: "0.05",
    seed: "200",
    price: FEEDS.BTC,
  },
  {
    key: "ETH",
    display: "Ether",
    origin: "test",
    name: "TintSwap Ether",
    symbol: "tETH",
    decimals: 18,
    confidentialName: "Confidential TintSwap ETH",
    confidentialSymbol: "ctETH",
    drop: "1",
    seed: "5000",
    price: FEEDS.ETH,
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
    price: FEEDS.BNB,
  },
  {
    key: "XAU",
    display: "Gold",
    origin: "test",
    name: "TintSwap Gold",
    symbol: "tXAU",
    decimals: 18,
    confidentialName: "Confidential TintSwap Gold",
    confidentialSymbol: "ctXAU",
    drop: "1",
    seed: "3000",
    price: FEEDS.XAU,
  },
  {
    key: "SOL",
    display: "Solana",
    origin: "test",
    name: "TintSwap Solana",
    symbol: "tSOL",
    decimals: 18,
    confidentialName: "Confidential TintSwap SOL",
    confidentialSymbol: "ctSOL",
    drop: "5",
    seed: "50000",
    price: FEEDS.SOL,
  },
  {
    key: "XRP",
    display: "XRP",
    origin: "test",
    name: "TintSwap XRP",
    symbol: "tXRP",
    decimals: 18,
    confidentialName: "Confidential TintSwap XRP",
    confidentialSymbol: "ctXRP",
    drop: "500",
    seed: "2000000",
    price: FEEDS.XRP,
  },
  {
    key: "DOGE",
    display: "Dogecoin",
    origin: "test",
    name: "TintSwap Dogecoin",
    symbol: "tDOGE",
    decimals: 18,
    confidentialName: "Confidential TintSwap DOGE",
    confidentialSymbol: "ctDOGE",
    drop: "2000",
    seed: "10000000",
    price: FEEDS.DOGE,
  },
  {
    key: "XAG",
    display: "Silver",
    origin: "test",
    name: "TintSwap Silver",
    symbol: "tXAG",
    decimals: 18,
    confidentialName: "Confidential TintSwap XAG",
    confidentialSymbol: "ctXAG",
    drop: "20",
    seed: "200000",
    price: FEEDS.XAG,
  },
  {
    key: "EUR",
    display: "Euro",
    origin: "test",
    name: "TintSwap Euro",
    symbol: "tEUR",
    decimals: 18,
    confidentialName: "Confidential TintSwap EUR",
    confidentialSymbol: "ctEUR",
    drop: "1000",
    seed: "5000000",
    price: FEEDS.EUR,
  },
  stock("TSLA", "Tesla", "Tesla", FEEDS.TSLA),
  stock("VOO", "S&P 500 fund", "S&P 500", FEEDS.SPY, "Fund"),
  stock("QQQ", "Nasdaq 100 fund", "Nasdaq 100", FEEDS.QQQ, "Fund"),
];

export const FAUCET = {
  cooldown: 86_400n,
  feeDrip: { amount: "0.005", dailyCap: "0.25", maxRecipientBalance: "0.002" },
};

export const POOL_FEE_BPS = 30;

function official(
  symbol: string,
  address: Address,
  name: string,
  price: PriceSource
): OfficialTokenConfig {
  return {
    key: `BSC_${symbol}`,
    display: `BNB Chain ${symbol}`,
    origin: "official",
    address,
    name,
    symbol,
    decimals: 18,
    confidentialName: `Confidential BNB Chain ${symbol}`,
    confidentialSymbol: `c${symbol}`,
    price,
  };
}

export const OFFICIAL_TOKENS: OfficialTokenConfig[] = [
  official("USDT", "0x337610d27c682E347C9cD60BD4b3b107C9d34dDd", "USDT Token", FEEDS.USDT),
  official("USDC", "0x64544969ed7EBf5f083679233325356EbE738930", "USDC Token", FEEDS.USDC),
  official("BTCB", "0x6ce8dA28E2f864420840cF74474eFf5fD80E65B8", "BTCB Token", FEEDS.BTC),
  official("ETH", "0xd66c6B4F0be8CE5b39D52E0Fd1344c389929B378", "ETH Token", FEEDS.ETH),
  official("DAI", "0xEC5dCb5Dbf4B114C9d0F65BcCAb49EC54F6A0867", "DAI Token", FEEDS.DAI),
  official("BUSD", "0xeD24FC36d5Ee211Ea25A80239Fb8C4Cfd80f12Ee", "Binance USD", {
    kind: "fixed",
    usd: "1",
  }),
  official("XRP", "0xa83575490D7df4E2F47b7D38ef351a2722cA45b9", "XRP Token", FEEDS.XRP),
];
