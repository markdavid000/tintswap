"use client";

import { useQueryClient } from "@tanstack/react-query";
import { zamaQueryKeys } from "@zama-fhe/sdk/query";
import { getAddress } from "viem";
import type { AppToken } from "@/config/tokens";

export function useRefreshHiddenBalances() {
  const queryClient = useQueryClient();
  return async (tokens: readonly AppToken[]) => {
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
