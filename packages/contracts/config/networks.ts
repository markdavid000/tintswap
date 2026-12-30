export type ExternalContracts = {
  usdcMock: `0x${string}`;
  confidentialUsdcMock: `0x${string}`;
  wbnb: `0x${string}`;
  pyth: `0x${string}`;
};

export const BSC_TESTNET_CHAIN_ID = 97;

export const USDC_MOCK_MAX_MINT = 1_000_000n * 10n ** 6n;

export const BSC_TESTNET: ExternalContracts = {
  usdcMock: "0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC",
  confidentialUsdcMock: "0xbD875FBC6048461f703691793049Da082CeF9e78",
  wbnb: "0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd",
  pyth: "0xACeA761c27A909d4D3895128EBe6370FDE2dF481",
};

const RECORD_NAMES: Record<string, string> = { bscTestnetOwner: "bscTestnet" };

export function deploymentFile(networkName: string): string {
  return `deployments/${RECORD_NAMES[networkName] ?? networkName}.json`;
}
