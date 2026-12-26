// Small motion helpers shared by the client components. Everything here respects prefers-reduced-motion.
export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const scrollBehavior = (): ScrollBehavior => prefersReducedMotion() ? "auto" : "smooth";

/** Pulling past an edge moves less the further it goes and never passes `limit`. */
export const rubberBand = (distance: number, limit: number) => limit * (1 - 1 / (distance / limit * 0.55 + 1));

/** Fades an element out before it is removed. Resolves at once when motion is reduced. */
export async function fadeOut(element: Element | null | undefined) {
  if (!element || prefersReducedMotion()) return;
  await element.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.96)" }], { duration: 160, easing: "ease-out", fill: "forwards" }).finished.catch(() => undefined);
}
