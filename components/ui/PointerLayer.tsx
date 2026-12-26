"use client";

import { useEffect, useRef } from "react";

/**
 * One tooltip and one cursor label for the whole site, driven by attributes:
 * data-tooltip names an icon button on hover or keyboard focus; data-cursor follows the mouse and says what a click does.
 * Both are visual only, because the elements already carry an accessible name.
 */
export function PointerLayer() {
  const tooltip = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tip = tooltip.current!, tag = cursor.current!;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let shown: Element | null = null;
    const hide = () => { clearTimeout(timer); shown = null; delete tip.dataset.open; };
    const show = (host: HTMLElement, delay: number) => {
      if (host === shown) return;
      hide(); shown = host;
      timer = setTimeout(() => {
        const box = host.getBoundingClientRect();
        if (!host.isConnected || !host.dataset.tooltip) return;
        tip.textContent = host.dataset.tooltip;
        const above = box.bottom + 48 > window.innerHeight;
        const half = tip.offsetWidth / 2 + 8;
        tip.style.left = `${Math.min(Math.max(box.left + box.width / 2, half), document.documentElement.clientWidth - half)}px`;
        tip.style.top = above ? `${box.top - 8 - tip.offsetHeight}px` : `${box.bottom + 8}px`;
        tip.dataset.open = "";
      }, delay);
    };
    const over = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const target = event.target as Element;
      const host = target.closest<HTMLElement>("[data-tooltip]");
      if (host) show(host, 320); else hide();
      const context = target.closest<HTMLElement>("[data-cursor]");
      if (context) { tag.textContent = context.dataset.cursor!; tag.dataset.open = ""; move(event); } else delete tag.dataset.open;
    };
    const move = (event: PointerEvent) => { if (tag.dataset.open !== undefined) tag.style.translate = `${event.clientX + 16}px ${event.clientY + 16}px`; };
    const focus = (event: FocusEvent) => {
      const host = (event.target as Element).closest<HTMLElement>("[data-tooltip]");
      if (host?.matches(":focus-visible")) show(host, 0);
    };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") hide(); };
    const leave = () => { hide(); delete tag.dataset.open; };
    document.addEventListener("pointerover", over);
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", hide);
    document.addEventListener("pointerdown", leave);
    document.addEventListener("keydown", key);
    document.documentElement.addEventListener("pointerleave", leave);
    window.addEventListener("scroll", hide, { passive: true, capture: true });
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("pointerdown", leave);
      document.removeEventListener("keydown", key);
      document.documentElement.removeEventListener("pointerleave", leave);
      window.removeEventListener("scroll", hide, { capture: true });
    };
  }, []);
  return <><div ref={tooltip} className="tooltip" aria-hidden="true" /><div ref={cursor} className="cursor-label" aria-hidden="true" /></>;
}
