"use client";

import { prefersReducedMotion } from "@/lib/motion";

/** Pulls its one button up to 8px towards the mouse. Touch and reduced motion leave it still. */
export function Magnetic({ children }: { children: React.ReactNode }) {
  const pull = (event: React.PointerEvent<HTMLSpanElement>) => {
    if (event.pointerType !== "mouse" || prefersReducedMotion()) return;
    const box = event.currentTarget.getBoundingClientRect();
    const at = (point: number, start: number, size: number) => ((point - start) / size - 0.5) * 16;
    event.currentTarget.style.setProperty("--pull", `${at(event.clientX, box.left, box.width)}px ${at(event.clientY, box.top, box.height)}px`);
  };
  return <span className="magnetic" onPointerMove={pull} onPointerLeave={event => event.currentTarget.style.removeProperty("--pull")}>{children}</span>;
}
