import type { ReactNode } from "react";
import { SiteFrame } from "@/components/layout/site-frame";
import { Providers } from "../providers";

export default function TradeLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <Providers>
      <SiteFrame>{children}</SiteFrame>
    </Providers>
  );
}
