import { english, generateMnemonic, mnemonicToAccount } from "viem/accounts";

const mnemonic = generateMnemonic(english);
const { address } = mnemonicToAccount(mnemonic);

console.log(`
New TintSwap deployer wallet

Address (safe to share): ${address}

Seed phrase (secret, shown once):
${mnemonic}

Next:
  1. pnpm exec hardhat keystore set BSC_TESTNET_MNEMONIC   and paste the seed phrase
  2. Write the seed phrase down somewhere offline. Whoever has it owns every TintSwap contract.
  3. Clear this terminal: run  clear  then press Cmd+K.
`);
