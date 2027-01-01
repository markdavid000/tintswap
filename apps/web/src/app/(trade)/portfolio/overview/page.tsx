import { LatestActivity } from "@/features/activity";
import { PortfolioOverview } from "@/features/portfolio";

export default function PortfolioOverviewPage() {
  return <PortfolioOverview activity={<LatestActivity />} />;
}
