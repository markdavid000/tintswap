import type { PointerEvent } from "react";

const MAX_TILT = 14;

export function usePointerTilt() {
  function onPointerMove(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    event.currentTarget.style.setProperty("--tilt-x", `${(-y * MAX_TILT).toFixed(2)}deg`);
    event.currentTarget.style.setProperty("--tilt-y", `${(x * MAX_TILT * 1.4).toFixed(2)}deg`);
    event.currentTarget.style.setProperty("--tilt-z", "0deg");
  }

  function onPointerLeave(event: PointerEvent<HTMLElement>) {
    for (const name of ["--tilt-x", "--tilt-y", "--tilt-z"]) {
      event.currentTarget.style.removeProperty(name);
    }
  }

  return { onPointerMove, onPointerLeave };
}
