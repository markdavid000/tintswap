"use client";

import { ZamaProvider } from "@zama-fhe/react-sdk";
import { createConfig } from "@zama-fhe/react-sdk/wagmi";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import { web } from "@zama-fhe/sdk/web";
import { useState, type ReactNode } from "react";
import type { Config } from "wagmi";

const REVEAL_DAYS = 365;

export function AppZamaProvider({
  wagmiConfig,
  children,
}: {
  wagmiConfig: Config;
  children: ReactNode;
}) {
  const [config] = useState(() =>
    createConfig({
      chains: [bscTestnet],
      wagmiConfig,
      relayers: { [bscTestnet.id]: web() },
      runtime: { singleThread: true },
      permitTTL: REVEAL_DAYS,
      transportKeyPairTTL: REVEAL_DAYS * 24 * 60 * 60,
    })
  );
  return <ZamaProvider config={config}>{children}</ZamaProvider>;
}
