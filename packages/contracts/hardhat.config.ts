import fhevmPlugin from "@fhevm/hardhat-plugin-v3";
import hardhatKeystore from "@nomicfoundation/hardhat-keystore";
import hardhatNetworkHelpers from "@nomicfoundation/hardhat-network-helpers";
import hardhatNodeTestRunner from "@nomicfoundation/hardhat-node-test-runner";
import hardhatViem from "@nomicfoundation/hardhat-viem";
import hardhatViemAssertions from "@nomicfoundation/hardhat-viem-assertions";
import hardhatUpgrades from "@openzeppelin/hardhat-upgrades/viem";
import { configVariable, defineConfig } from "hardhat/config";

export default defineConfig({
  plugins: [
    hardhatViem,
    hardhatViemAssertions,
    hardhatNodeTestRunner,
    hardhatNetworkHelpers,
    hardhatKeystore,
    fhevmPlugin,
    hardhatUpgrades,
  ],
  solidity: {
    version: "0.8.27",
    settings: {
      optimizer: { enabled: true, runs: 800 },
      evmVersion: "cancun",
      metadata: { bytecodeHash: "none" },
    },
  },
  networks: {
    hardhatMainnet: {
      type: "edr-simulated",
      chainType: "l1",
    },
    bscTestnet: {
      type: "http",
      chainType: "l1",
      chainId: 97,
      url: configVariable("BSC_TESTNET_RPC_URL"),
      accounts: {
        mnemonic: configVariable("BSC_TESTNET_MNEMONIC"),
        path: "m/44'/60'/0'/0",
        count: 1,
      },
    },
    bscTestnetOwner: {
      type: "http",
      chainType: "l1",
      chainId: 97,
      url: configVariable("BSC_TESTNET_RPC_URL"),
      accounts: {
        mnemonic: configVariable("BSC_TESTNET_OWNER_MNEMONIC"),
        path: "m/44'/60'/0'/0",
        count: 1,
      },
    },
  },
});
