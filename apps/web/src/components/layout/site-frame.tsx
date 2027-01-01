import type { ReactNode } from "react";
import { AppFooter } from "./app-footer";
import { AppHeader } from "./app-header";

export function SiteFrame({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      <AppFooter />
    </div>
  );
}
