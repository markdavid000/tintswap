import { english, generateMnemonic, mnemonicToAccount } from "viem/accounts";

const mnemonic = generateMnemonic(english);
const { address } = mnemonicToAccount(mnemonic);

console.log(`
New TintSwap wallet

Address (safe to share): ${address}

Seed phrase (secret, shown once):
${mnemonic}

Next:
  1. Save the seed phrase in the keystore under the name for this wallet's job:
       pnpm exec hardhat keystore set BSC_TESTNET_OWNER_MNEMONIC   for the owner wallet, which controls every contract
       pnpm exec hardhat keystore set BSC_TESTNET_MNEMONIC         for the funding wallet, which only pays for top-ups
     Never save a new phrase over a name that already holds one.
  2. Write the seed phrase down somewhere offline.
  3. Clear this terminal: run  clear  then press Cmd+K.
`);
