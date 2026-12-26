import type { ChainlinkFeeds } from "./tokens.js";

export type ExternalContracts = {
  usdcMock: `0x${string}`;
  confidentialUsdcMock: `0x${string}`;
  wbnb: `0x${string}`;
  pyth: `0x${string}`;
  chainlink: ChainlinkFeeds;
};

export const BSC_TESTNET: ExternalContracts = {
  usdcMock: "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC",
  confidentialUsdcMock: "0xbD875FBC6048461f703691793049Da082CeF9e78",
  wbnb: "0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd",
  pyth: "0x5744Cbf430D99456a0A8771208b674F27f8EF0Fb",
  chainlink: {
    BNB: "0x2514895c72f50D8bd4B4F9b1110F0D6bD2c97526",
    BTC: "0x5741306c21795FdCBb9b265Ea0255F499DFe515C",
    ETH: "0x143db3CEEfbdfe5631aDD3E50f7614B6ba708BA7",
    XAU: "0x4E08A779a85d28Cc96515379903A6029487CEbA0",
  },
};
