import type { Metadata } from "next";
import { StartPage, startMeta } from "@/features/start";

export const metadata: Metadata = startMeta;

export default function Start() {
  return (
    <main className="px-4 pt-6 pb-16 sm:pt-10">
      <StartPage />
    </main>
  );
}
