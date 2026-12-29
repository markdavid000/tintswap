import { FaucetCard } from "@/features/faucet";

export default function FaucetPage() {
  return (
    <main className="flex h-[calc(100dvh-72px)] flex-col overflow-hidden px-4 pt-6 pb-6 sm:pt-10 sm:pb-10">
      <FaucetCard />
    </main>
  );
}
