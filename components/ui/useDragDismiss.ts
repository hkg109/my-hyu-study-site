"use client";

import { useRef, type PointerEvent } from "react";
import { rubberBand } from "@/lib/motion";

const CLOSE_DISTANCE = 96, CLOSE_SPEED = 0.6;

/** Handlers for a sheet's or drawer's heading: drag it towards its edge to close it. Pulling the other way stretches like a rubber band. */
export function useDragDismiss(edge: "down" | "left" | "right", onDismiss: () => void) {
  const drag = useRef<{ panel: HTMLElement; start: number; offset: number; time: number } | null>(null);
  const position = (event: PointerEvent) => edge === "down" ? event.clientY : event.clientX;
  const end = (event: PointerEvent, cancelled = false) => {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    delete current.panel.dataset.dragging;
    current.panel.style.translate = "";
    const speed = current.offset / Math.max(1, event.timeStamp - current.time);
    if (!cancelled && (current.offset > CLOSE_DISTANCE || (current.offset > 24 && speed > CLOSE_SPEED))) onDismiss();
  };
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      const panel = event.currentTarget.closest<HTMLElement>("[role=dialog]");
      if (event.button !== 0 || !panel || (event.target as Element).closest("button,a,input")) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      panel.dataset.dragging = "";
      drag.current = { panel, start: position(event), offset: 0, time: event.timeStamp };
    },
    onPointerMove: (event: PointerEvent) => {
      const current = drag.current;
      if (!current) return;
      const sign = edge === "left" ? -1 : 1;
      const pulled = (position(event) - current.start) * sign;
      current.offset = pulled >= 0 ? pulled : -rubberBand(-pulled, 72);
      current.panel.style.translate = edge === "down" ? `0 ${current.offset}px` : `${current.offset * sign}px 0`;
    },
    onPointerUp: (event: PointerEvent) => end(event),
    onPointerCancel: (event: PointerEvent) => end(event, true),
  };
}
