import { TradeCard } from "@/components/shared/trade-card";
import { type TradeTab, TradeTabs } from "@/components/shared/trade-tabs";
import { InfoCircleIcon } from "@/components/ui/icons";
import { ordersCopy } from "../copy";

export function ComingSoon({ tab, title }: { tab: TradeTab; title: string }) {
  return (
    <TradeCard title={title} heading={<TradeTabs active={tab} />} className="max-w-[520px]">
      <div
        role="status"
        className="flex flex-col items-center gap-3 px-6 py-14 text-center text-muted-foreground"
      >
        <InfoCircleIcon aria-hidden className="size-8 text-accent" />
        <p className="text-xl font-semibold text-foreground">{ordersCopy.comingSoon.title}</p>
        <p>{ordersCopy.comingSoon.body}</p>
      </div>
    </TradeCard>
  );
}
