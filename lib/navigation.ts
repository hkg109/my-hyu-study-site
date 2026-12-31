// The site's main sections. The desktop header and the mobile drawer both render this list.
export interface PrimaryNavItem { href: string; label: string; icon: "lectures" | "practice" | "problems" | "review" | "blog"; matches: string[] }

export const PRIMARY_NAV: PrimaryNavItem[] = [
  { href: "/lectures", label: "강의 정리", icon: "lectures", matches: ["/lectures"] },
  // The unlock page belongs to the practice section.
  { href: "/practice", label: "족보", icon: "practice", matches: ["/practice", "/unlock"] },
  { href: "/problems", label: "문제", icon: "problems", matches: ["/problems"] },
  { href: "/review", label: "복습", icon: "review", matches: ["/review"] },
  { href: "/blog", label: "블로그", icon: "blog", matches: ["/blog", "/admin/blog"] },
];

export const isNavActive = (pathname: string, item: PrimaryNavItem) =>
  item.matches.some(prefix => pathname === prefix || pathname.startsWith(`${prefix}/`));

const sectionIndex = (section: string) => PRIMARY_NAV.findIndex(item => item.matches.includes(`/${section === "locked" ? "lectures" : section}`));

/** Which way a page change goes: into a page, to the next document or to a menu further right is "forward"; the opposite is "back". */
export function navDirection(from: string, to: string): "forward" | "back" {
  const parts = (path: string) => path.split("/").filter(Boolean);
  // The unlock page stands in front of a document, so it counts as deep as one.
  const depth = (path: string) => path === "/unlock" ? 5 : parts(path).length;
  if (depth(from) !== depth(to)) return depth(to) > depth(from) ? "forward" : "back";
  const sections = sectionIndex(parts(to)[0] ?? "") - sectionIndex(parts(from)[0] ?? "");
  return (sections || to.localeCompare(from, undefined, { numeric: true })) >= 0 ? "forward" : "back";
}
