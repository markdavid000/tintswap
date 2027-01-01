"use client";

import type { ReactNode } from "react";
import { usePortfolioOverview } from "../hooks/use-portfolio-overview";
import { ActionTiles } from "./action-tiles";
import { ReceiveDialog } from "./receive-dialog";
import { TopTokens } from "./top-tokens";
import { TotalValue } from "./total-value";

export function PortfolioOverview({ activity }: { activity: ReactNode }) {
  const page = usePortfolioOverview();
  return (
    <div className="flex flex-col gap-8">
      <TotalValue holdings={page.holdings} />
      <ActionTiles onReceive={() => page.receive.setOpen(true)} />
      <div className="grid gap-8 lg:grid-cols-2">
        <TopTokens holdings={page.holdings} top={page.top} />
        {activity}
      </div>
      {page.address && (
        <ReceiveDialog
          address={page.address}
          open={page.receive.open}
          onOpenChange={page.receive.setOpen}
          onCopy={() => void page.receive.copyAddress()}
        />
      )}
    </div>
  );
}
