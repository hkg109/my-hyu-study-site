"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import { prefersReducedMotion } from "@/lib/motion";

/**
 * After every render, slides the list's [data-flip] items from their previous place to the new one.
 * Offsets ignore running animations, and "add" stacks a new move on an unfinished one instead of jumping.
 */
export function useFlip(list: RefObject<HTMLElement | null>) {
  const last = useRef<{ width: number; places: Map<string, { top: number; left: number }> }>(undefined);
  useLayoutEffect(() => {
    const root = list.current;
    if (!root) { last.current = undefined; return; }
    const previous = last.current;
    const places = new Map<string, { top: number; left: number }>();
    const still = prefersReducedMotion() || !previous || previous.width !== root.offsetWidth;
    for (const item of root.querySelectorAll<HTMLElement>("[data-flip]")) {
      const place = { top: item.offsetTop, left: item.offsetLeft };
      places.set(item.dataset.flip!, place);
      if (still || item.dataset.dragging !== undefined) continue;
      const before = previous.places.get(item.dataset.flip!);
      if (!before) item.animate([{ opacity: 0, transform: "scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "ease-out" });
      else if (before.top !== place.top || before.left !== place.left) {
        item.animate([{ transform: `translate(${before.left - place.left}px,${before.top - place.top}px)` }, { transform: "translate(0,0)" }], { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)", composite: "add" });
      }
    }
    last.current = { width: root.offsetWidth, places };
  });
}
