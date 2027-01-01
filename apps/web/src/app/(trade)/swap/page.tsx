import { TradeTabs } from "@/components/shared/trade-tabs";
import { SwapCard } from "@/features/swap";

export default function SwapPage() {
  return (
    <main className="px-4 pt-14 pb-24 sm:pt-[120px]">
      <SwapCard heading={<TradeTabs active="swap" />} />
    </main>
  );
}
