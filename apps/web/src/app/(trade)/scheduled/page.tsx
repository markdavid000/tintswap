import type { Metadata } from "next";
import { ScheduledPage, scheduledMeta } from "@/features/orders";

export const metadata: Metadata = scheduledMeta;

export default function Scheduled() {
  return (
    <main className="px-4 pt-14 pb-24 sm:pt-[120px]">
      <ScheduledPage />
    </main>
  );
}
