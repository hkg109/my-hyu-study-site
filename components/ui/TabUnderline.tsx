"use client";

import { useLayoutEffect, useRef } from "react";

/** Last child of a tab row: a line that slides under the selected tab. `active` changes whenever the selection does. */
export function TabUnderline({ active }: { active: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const line = ref.current, row = line?.parentElement;
    if (!line || !row) return;
    const place = () => {
      const tab = row.querySelector<HTMLElement>("[aria-selected=true],[aria-current=page],[aria-pressed=true]");
      line.style.width = `${tab?.offsetWidth ?? 0}px`;
      if (tab) line.style.transform = `translate(${tab.offsetLeft}px,${tab.offsetTop + tab.offsetHeight - 2}px)`;
    };
    place();
    // The first placement must not slide in from the corner.
    const frame = requestAnimationFrame(() => { line.dataset.ready = ""; });
    const observer = new ResizeObserver(place);
    observer.observe(row);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [active]);
  return <span ref={ref} className="tab-underline" aria-hidden="true" />;
}
