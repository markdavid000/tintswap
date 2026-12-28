import type { ReactNode } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { Providers } from "../providers";

export default function TradeLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <Providers>
      <AppHeader />
      {children}
    </Providers>
  );
}
