import { parseEther } from "viem";

export const TOP_UP = {
  faucetFloor: parseEther("0.1"),
  faucetTarget: parseEther("0.25"),
  fundingReserve: parseEther("0.02"),
  relayerFloor: parseEther("0.005"),
  relayerTarget: parseEther("0.01"),
  keeperFloor: parseEther("0.02"),
  keeperTarget: parseEther("0.05"),
  poolAmount: parseEther("0.02"),
  weekSeconds: 7n * 24n * 60n * 60n,
  firstMonday: 345_600n,
  poolWindowSeconds: 6n * 60n * 60n,
  minBlockMilliseconds: 400n,
  maxLogBlocks: 10_000n,
};
