import { HomeHero, LandingSections } from "@/features/landing";
import { SwapCard } from "@/features/swap";

export default function HomePage() {
  return (
    <>
      <HomeHero trade={<SwapCard stage />} />
      <LandingSections />
    </>
  );
}
