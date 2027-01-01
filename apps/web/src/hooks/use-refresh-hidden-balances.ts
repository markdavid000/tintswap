"use client";

import { useQueryClient } from "@tanstack/react-query";
import { getAddress } from "viem";
import type { AppToken } from "@/config/tokens";
import { useZama } from "./use-zama-loader";

export function useRefreshHiddenBalances() {
  const zama = useZama();
  const queryClient = useQueryClient();
  return async (tokens: readonly AppToken[]) => {
    const { zamaQueryKeys } = (await zama.load()).query;
    await Promise.all([
      ...tokens.map((token) =>
        queryClient.invalidateQueries({
          queryKey: zamaQueryKeys.confidentialBalance.token(getAddress(token.confidentialAddress)),
        })
      ),
      queryClient.invalidateQueries({ queryKey: zamaQueryKeys.confidentialBalances.all }),
    ]);
  };
}
