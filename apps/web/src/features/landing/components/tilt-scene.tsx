"use client";

import type { ReactNode } from "react";
import { usePointerTilt } from "../hooks/use-pointer-tilt";

interface TiltSceneProps {
  children: ReactNode;
  className?: string;
}

export function TiltScene({ children, className }: TiltSceneProps) {
  const tilt = usePointerTilt();
  return (
    <div data-tilt-scene {...tilt} className={className}>
      {children}
    </div>
  );
}
