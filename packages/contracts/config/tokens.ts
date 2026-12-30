export type PriceSource =
  { kind: "fixed"; usd: string } | { kind: "pyth"; priceId: `0x${string}`; proId: number };

type Address = `0x${string}`;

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

export const PYTH_MAX_AGE = 60n;

function stock(
  key: string,
  display: string,
  company: string,
  priceId: `0x${string}`,
  proId: number,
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
    price: { kind: "pyth", priceId, proId },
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
    price: {
      kind: "pyth",
      priceId: "0xe62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43",
      proId: 1,
    },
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
    price: {
      kind: "pyth",
      priceId: "0xff61491a931112ddf1bd8147cd1b641375f79f5825126d665480874634fd0ace",
      proId: 2,
    },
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
    price: {
      kind: "pyth",
      priceId: "0x2f95862b045670cd22bee3114c39763a4a08beeb663b145d283c31d7d1101c4f",
      proId: 15,
    },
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
    price: {
      kind: "pyth",
      priceId: "0x765d2ba906dbc32ca17cc11f5310a89e9ee1f6420508c63861f2f8ba4ee34bb2",
      proId: 346,
    },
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
    price: {
      kind: "pyth",
      priceId: "0xef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d",
      proId: 6,
    },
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
    price: {
      kind: "pyth",
      priceId: "0xec5d399846a9209f3fe5881d70aae9268c94339ff9817e8d18ff19fa05eea1c8",
      proId: 14,
    },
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
    price: {
      kind: "pyth",
      priceId: "0xdcef50dd0a4cd2dcc17e45df1676dcb336a11a61c69df7a0299b0150c672d25c",
      proId: 13,
    },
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
    price: {
      kind: "pyth",
      priceId: "0xf2fb02c32b055c805e7238d628e5e9dadef274376114eb1f012337cabe93871e",
      proId: 345,
    },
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
    price: {
      kind: "pyth",
      priceId: "0xa995d00bb36a63cef7fd2c287dc105fc8f3d93779f062f09551b0af3e81ec30b",
      proId: 327,
    },
  },
  stock(
    "TSLA",
    "Tesla",
    "Tesla",
    "0x16dad506d7db8da01c87581c87ca897a012a153557d4d578c3b9c9e1bc0632f1",
    1435
  ),
  stock(
    "VOO",
    "S&P 500 fund",
    "S&P 500",
    "0x236b30dd09a9c00dfeec156c7b1efd646c0f01825a1758e3e4a0679e3bdff179",
    1472,
    "Fund"
  ),
  stock(
    "QQQ",
    "Nasdaq 100 fund",
    "Nasdaq 100",
    "0x9695e2b96ea7b3859da9ed25b7a46a920a776e2fdae19a7bcfdf2b219230452d",
    1363,
    "Fund"
  ),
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
  official("USDT", "0x337610d27c682E347C9cD60BD4b3b107C9d34dDd", "USDT Token", {
    kind: "pyth",
    priceId: "0x2b89b9dc8fdf9f34709a5b106b472f0f39bb6ca9ce04b0fd7f2e971688e2e53b",
    proId: 8,
  }),
  official("USDC", "0x64544969ed7EBf5f083679233325356EbE738930", "USDC Token", {
    kind: "pyth",
    priceId: "0xeaa020c61cc479712813461ce153894a96a6c00b21ed0cfc2798d1f9a9e9c94a",
    proId: 7,
  }),
  official("BTCB", "0x6ce8dA28E2f864420840cF74474eFf5fD80E65B8", "BTCB Token", {
    kind: "pyth",
    priceId: "0xe62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43",
    proId: 1,
  }),
  official("ETH", "0xd66c6B4F0be8CE5b39D52E0Fd1344c389929B378", "ETH Token", {
    kind: "pyth",
    priceId: "0xff61491a931112ddf1bd8147cd1b641375f79f5825126d665480874634fd0ace",
    proId: 2,
  }),
  official("DAI", "0xEC5dCb5Dbf4B114C9d0F65BcCAb49EC54F6A0867", "DAI Token", {
    kind: "pyth",
    priceId: "0xb0948a5e5313200c632b51bb5ca32f6de0d36e9950a942d19751e833f70dabfd",
    proId: 202,
  }),
  official("BUSD", "0xeD24FC36d5Ee211Ea25A80239Fb8C4Cfd80f12Ee", "Binance USD", {
    kind: "fixed",
    usd: "1",
  }),
  official("XRP", "0xa83575490D7df4E2F47b7D38ef351a2722cA45b9", "XRP Token", {
    kind: "pyth",
    priceId: "0xec5d399846a9209f3fe5881d70aae9268c94339ff9817e8d18ff19fa05eea1c8",
    proId: 14,
  }),
];
