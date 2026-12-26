"use client";

import { useId, useRef } from "react";

interface Props {
  /** The trigger's content; an icon-only trigger also needs `label`. */
  trigger: React.ReactNode;
  label?: string;
  triggerClassName?: string;
  className?: string;
  /** For menus: choosing an item closes it. */
  closeOnClick?: boolean;
  children: React.ReactNode;
}

/** A small panel next to its button. The browser's popover handles light dismiss, Escape, focus return and stacking. */
export function Popover({ trigger, label, triggerClassName, className = "", closeOnClick, children }: Props) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const place = () => {
    if (!button.current || !panel.current) return;
    const box = button.current.getBoundingClientRect();
    const width = document.documentElement.clientWidth, height = window.innerHeight;
    const below = height - box.bottom > 320 || box.top < height / 2;
    const toRight = box.left + box.width / 2 < width / 2;
    Object.assign(panel.current.style, {
      top: below ? `${box.bottom + 8}px` : "auto", bottom: below ? "auto" : `${height - box.top + 8}px`,
      left: toRight ? `${Math.max(8, box.left)}px` : "auto", right: toRight ? "auto" : `${Math.max(8, width - box.right)}px`,
      maxHeight: `${(below ? height - box.bottom : box.top) - 16}px`,
      transformOrigin: `${below ? "top" : "bottom"} ${toRight ? "left" : "right"}`,
    });
  };
  const follow = (open: boolean) => {
    const change = open ? window.addEventListener : window.removeEventListener;
    change("scroll", place, true); change("resize", place);
  };
  return <>
    <button ref={button} type="button" popoverTarget={id} aria-label={label} data-tooltip={label} className={triggerClassName}>{trigger}</button>
    <div ref={panel} id={id} popover="auto" className={`popover ${className}`} onBeforeToggle={event => { if (event.newState === "open") place(); follow(event.newState === "open"); }}
      onClick={event => { if (closeOnClick && (event.target as Element).closest("button,a")) panel.current?.hidePopover(); }}>{children}</div>
  </>;
}
