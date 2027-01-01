"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ConnectWalletDialog } from "@/components/shared/connect-wallet-dialog";
import { ButtonLink } from "@/components/ui/button";
import { startCopy } from "../copy";
import { useStartPage } from "../hooks/use-start-page";
import { WalletStep } from "./wallet-step";

interface StepProps {
  id: string;
  number: number;
  title: string;
  body: string;
  children: ReactNode;
}

function Step({ id, number, title, body, children }: StepProps) {
  return (
    <li
      aria-labelledby={`start-${id}`}
      className="flex gap-4 rounded-[24px] bg-surface p-4 shadow-card sm:p-5"
    >
      <span
        aria-hidden
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-accent font-semibold text-accent-foreground tabular-nums"
      >
        {number}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="sr-only">{startCopy.stepLabel(number)}</span>
          <h2 id={`start-${id}`} className="text-lg font-semibold text-foreground">
            {title}
          </h2>
          <p className="text-[15px] text-muted-foreground md:text-base">{body}</p>
        </div>
        {children}
      </div>
    </li>
  );
}

const moreLink =
  "rounded-full font-semibold text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-4 focus-visible:ring-accent/25";

const LINK_STEPS = [
  { id: "faucet", href: "/faucet", copy: startCopy.faucet },
  { id: "swap", href: "/swap", copy: startCopy.swap },
  { id: "privacy", href: "/privacy", copy: startCopy.privacy },
] as const;

export function StartPage() {
  const page = useStartPage();
  const wallet = page.wallet;

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold text-foreground">{startCopy.title}</h1>
        <p className="text-base text-muted-foreground">{startCopy.intro}</p>
      </header>

      <ol aria-label={startCopy.stepsLabel} className="flex flex-col gap-3">
        <Step id="wallet" number={1} title={startCopy.wallet.title} body={startCopy.wallet.body}>
          <WalletStep
            state={wallet.state}
            connecting={wallet.connecting}
            onTryGuest={page.tryGuest}
            onConnect={() => page.setConnectOpen(true)}
            onSwitch={wallet.switchNetwork}
          />
        </Step>
        {LINK_STEPS.map((step, index) => (
          <Step
            key={step.id}
            id={step.id}
            number={index + 2}
            title={step.copy.title}
            body={step.copy.body}
          >
            <ButtonLink href={step.href} variant="soft" className="w-fit">
              {step.copy.action}
            </ButtonLink>
          </Step>
        ))}
      </ol>

      <nav
        aria-label={startCopy.more}
        className="flex flex-wrap items-center gap-x-5 gap-y-2 px-2 text-base"
      >
        <span className="text-muted-foreground">{startCopy.more}</span>
        <Link href="/how-it-works" className={moreLink}>
          {startCopy.howItWorks}
        </Link>
        <Link href="/developers" className={moreLink}>
          {startCopy.developers}
        </Link>
      </nav>

      <ConnectWalletDialog
        open={page.connectOpen}
        onOpenChange={page.setConnectOpen}
        wallets={wallet.wallets}
        connecting={wallet.connecting}
        onConnect={wallet.connect}
      />
    </div>
  );
}
