import type { ReactNode } from "react";
import { AppFooter } from "@/components/layout/app-footer";
import { AppHeader } from "@/components/layout/app-header";
import { Providers } from "../providers";

export default function TradeLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <Providers>
      <AppHeader />
      {children}
      <AppFooter />
    </Providers>
  );
}
