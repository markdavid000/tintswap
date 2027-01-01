import type { ComponentType } from "react";
import { ChartIcon, EyeClosedIcon, ReceiveIcon, SwitchIcon } from "@/components/ui/icons";
import type { ContractEntry } from "../lib/directory";
import { AddressLine } from "./address-line";

const CONTRACT_ICON: Record<ContractEntry["key"], ComponentType<{ className?: string }>> = {
  pool: SwitchIcon,
  bnbPool: SwitchIcon,
  prices: ChartIcon,
  faucet: ReceiveIcon,
  bnbShield: EyeClosedIcon,
};

interface ContractListProps {
  contracts: readonly ContractEntry[];
}

export function ContractList({ contracts }: ContractListProps) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {contracts.map((contract) => {
        const Icon = CONTRACT_ICON[contract.key];
        return (
          <li
            key={contract.key}
            className="flex min-w-0 flex-col gap-4 rounded-[24px] bg-surface p-5 shadow-card"
          >
            <div className="flex items-start gap-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-2 text-foreground">
                <Icon className="size-5" />
              </span>
              <div className="flex min-w-0 flex-col gap-1">
                <h3 className="text-lg font-semibold break-words text-foreground">
                  {contract.name}
                </h3>
                <p className="text-[15px] text-muted-foreground sm:text-base">
                  {contract.description}
                </p>
              </div>
            </div>
            <AddressLine
              address={contract.address}
              name={contract.name}
              className="mt-auto justify-between rounded-[16px] bg-surface-2 py-1 pr-1 pl-4"
            />
          </li>
        );
      })}
    </ul>
  );
}
