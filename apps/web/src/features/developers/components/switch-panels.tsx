"use client";

import { type ReactNode, useState } from "react";
import { Segmented } from "@/components/shared/segmented";

interface Panel<T extends string> {
  value: T;
  label: string;
  content: ReactNode;
}

interface SwitchPanelsProps<T extends string> {
  label: string;
  panels: readonly [Panel<T>, ...Panel<T>[]];
}

export function SwitchPanels<T extends string>({ label, panels }: SwitchPanelsProps<T>) {
  const [first] = panels;
  const [value, setValue] = useState<T>(first.value);
  const active = panels.find((panel) => panel.value === value) ?? first;
  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label={label}
        value={value}
        onChange={setValue}
        options={panels.map((panel) => ({
          value: panel.value,
          label: panel.label,
          icon: <span>{panel.label}</span>,
        }))}
        className="w-full sm:w-fit sm:min-w-[320px]"
      />
      <div key={active.value} className="motion-swap">
        {active.content}
      </div>
    </div>
  );
}
