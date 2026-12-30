import type { ReactNode } from "react";
import { PortfolioFrame } from "@/components/layout/portfolio-frame";

export default function PortfolioLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <main className="px-4 pt-6 pb-16 sm:pt-10">
      <PortfolioFrame>{children}</PortfolioFrame>
    </main>
  );
}
