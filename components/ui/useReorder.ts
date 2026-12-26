"use client";

import { useEffect, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import { prefersReducedMotion } from "@/lib/motion";

/** Drag to reorder: the held item follows the pointer and `onMove` runs as it passes others, so they make room before the drop. */
export function useReorder(list: RefObject<HTMLElement | null>, onMove: (id: string, to: number) => void) {
  const move = useRef(onMove);
  useEffect(() => { move.current = onMove; });
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);

  return (event: ReactPointerEvent<HTMLElement>, id: string) => {
    const item = event.currentTarget.closest<HTMLElement>("[data-flip]");
    if (event.button !== 0 || !item || !list.current) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    const { pointerId } = event;
    const startY = event.pageY, startTop = item.offsetTop;
    let offset = 0;
    const follow = (pageY: number) => { offset = startTop + pageY - startY - item.offsetTop; item.style.transform = `translateY(${offset}px)`; };
    item.dataset.dragging = "";
    const onPointerMove = (next: PointerEvent) => {
      if (next.pointerId !== pointerId || !list.current) return;
      if (next.clientY < 120) window.scrollBy(0, -12); else if (next.clientY > window.innerHeight - 80) window.scrollBy(0, 12);
      const center = startTop + next.pageY - startY + item.offsetHeight / 2;
      const others = [...list.current.querySelectorAll<HTMLElement>("[data-flip]")].filter(other => other !== item);
      const to = others.filter(other => other.offsetTop + other.offsetHeight / 2 < center).length;
      const from = [...list.current.querySelectorAll("[data-flip]")].indexOf(item);
      if (to !== from) flushSync(() => move.current(id, to));
      follow(next.pageY);
    };
    const end = (next?: PointerEvent) => {
      if (next && next.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      stop.current = undefined;
      delete item.dataset.dragging;
      item.style.transform = "";
      if (!prefersReducedMotion()) item.animate([{ transform: `translateY(${offset}px)` }, { transform: "none" }], { duration: 240, easing: "cubic-bezier(.2,.8,.2,1)" });
    };
    stop.current = end;
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };
}
