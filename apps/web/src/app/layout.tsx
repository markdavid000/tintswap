import { cn } from "cn";
import type { Metadata } from "next";
import { Inter_Tight, Nunito } from "next/font/google";
import type { ReactNode } from "react";
import { siteConfig } from "@/config/site";
import { themeBootScript } from "@/config/theme";
import "./globals.css";

const interTight = Inter_Tight({ subsets: ["latin"], variable: "--font-inter-tight" });
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito" });

export const metadata: Metadata = {
  title: siteConfig.name,
  description: siteConfig.description,
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={cn(interTight.variable, nunito.variable)} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
