import type { Metadata } from "next";
import { LimitPage, limitMeta } from "@/features/orders";

export const metadata: Metadata = limitMeta;

export default function Limit() {
  return (
    <main className="px-4 pt-14 pb-24 sm:pt-[120px]">
      <LimitPage />
    </main>
  );
}
