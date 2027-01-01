import { LatestActivity } from "@/features/activity";
import { PortfolioOverview } from "@/features/portfolio";

export default function PortfolioPage() {
  return <PortfolioOverview activity={<LatestActivity />} />;
}
