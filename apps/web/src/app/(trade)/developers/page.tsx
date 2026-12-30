import type { Metadata } from "next";
import { DevelopersPage, developersMeta } from "@/features/developers";

export const metadata: Metadata = developersMeta;

export default function Developers() {
  return (
    <main className="px-4 pt-6 pb-16 sm:pt-10">
      <DevelopersPage />
    </main>
  );
}
