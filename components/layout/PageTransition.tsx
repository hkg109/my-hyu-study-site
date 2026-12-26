"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, ViewTransition } from "react";
import { navDirection } from "@/lib/navigation";

/** Slides pages: deeper or next comes in from the right, back or previous from the left. The key makes every route change an exit and an enter. */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const previous = useRef(path);
  // Runs inside the transition's update, before the browser resolves the animations that read data-nav.
  useLayoutEffect(() => {
    if (previous.current !== path) document.documentElement.dataset.nav = navDirection(previous.current, path);
    previous.current = path;
  }, [path]);
  return <ViewTransition key={path} enter="page" exit="page" default="none">{children}</ViewTransition>;
}
