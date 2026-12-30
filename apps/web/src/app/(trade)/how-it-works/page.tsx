import type { Metadata } from "next";
import { HowItWorksPage, howItWorksMeta } from "@/features/how-it-works";

export const metadata: Metadata = howItWorksMeta;

export default function HowItWorks() {
  return (
    <main className="px-4 pt-6 pb-16 sm:pt-10">
      <HowItWorksPage />
    </main>
  );
}
