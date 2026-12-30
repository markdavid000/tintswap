import { renderHook } from "@testing-library/react";
import { zamaQueryKeys } from "@zama-fhe/sdk/query";
import { getAddress } from "viem";
import { describe, expect, it, vi } from "vitest";
import { findToken } from "@/config/tokens";
import { useRefreshHiddenBalances } from "./use-refresh-hidden-balances";

const invalidate = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: invalidate }),
}));

describe("useRefreshHiddenBalances", () => {
  it("reads each changed token's hidden balance again, and every list of balances", async () => {
    const usdt = findToken("USDT");
    const btc = findToken("BTC");
    if (!usdt || !btc) throw new Error("Tokens are missing.");
    const refresh = renderHook(() => useRefreshHiddenBalances()).result.current;
    await refresh([usdt, btc]);
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: zamaQueryKeys.confidentialBalance.token(getAddress(usdt.confidentialAddress)),
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: zamaQueryKeys.confidentialBalance.token(getAddress(btc.confidentialAddress)),
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: zamaQueryKeys.confidentialBalances.all });
  });
});
