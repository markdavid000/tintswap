"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { WagmiProvider, createConfig, http } from "wagmi";
import { injected } from "wagmi/connectors";
import { Toaster } from "@/components/shared/toaster";
import { appChain } from "@/config/chain";
import { guest } from "@/lib/guest-connector";
import { createQueryClient } from "@/lib/query-client";
import { trackWalletSession } from "@/lib/wallet-session";
import { AppZamaProvider } from "./zama-provider";

const wagmiConfig = createConfig({
  chains: [appChain],
  connectors: [injected(), guest()],
  transports: { [appChain.id]: http() },
  ssr: true,
});
trackWalletSession(wagmiConfig);

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <AppZamaProvider wagmiConfig={wagmiConfig}>
          {children}
          <Toaster />
        </AppZamaProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
