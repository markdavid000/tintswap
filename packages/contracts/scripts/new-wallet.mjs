import {
  english,
  generateMnemonic,
  generatePrivateKey,
  mnemonicToAccount,
  privateKeyToAccount,
} from "viem/accounts";

if (process.argv[2] === "price-signer") {
  const key = generatePrivateKey();
  const { address } = privateKeyToAccount(key);
  console.log(`
New TintSwap price signer

Address (safe to share): ${address}

Private key (secret, shown once):
${key}

Next:
  1. Add the private key to the web app's server environment as PRICE_SIGNER_PRIVATE_KEY
     (Vercel project settings, and apps/web/.env.local for local runs). Never send funds to it.
  2. Give the address to the price contract:
       PRICE_SIGNER_ADDRESS=${address} pnpm --filter @tintswap/contracts upgrade-prices:bsc-testnet
  3. Clear this terminal: run  clear  then press Cmd+K.
`);
} else {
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
}
