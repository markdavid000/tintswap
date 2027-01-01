"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { Config } from "wagmi";
import { ZamaContext, useZamaLoader } from "@/hooks/use-zama-loader";

export function AppZamaProvider({
  wagmiConfig,
  children,
}: {
  wagmiConfig: Config;
  children: ReactNode;
}) {
  const queryClient = useQueryClient();
  const zama = useZamaLoader(
    async () => (await import("./zama-runtime")).createZamaRuntime(wagmiConfig),
    queryClient
  );
  return <ZamaContext value={zama}>{children}</ZamaContext>;
}
