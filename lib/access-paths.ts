// A locked lecture is served from /locked/… so its /lectures/… page can stay static (it only redirects).
// Exams are always rendered per request, so they keep their own path. Safe to import from client code.
export const lockedViewPath = (documentPath: string) => documentPath.replace(/^\/lectures\//, "/locked/");

// An exam marked section "problems" (self-made practice sets, mock exams) lives under /problems; the rest stay 족보 under /practice.
export const PROBLEMS_SECTION = "problems";
export const documentViewPath = (kind: "lectures" | "practice", slug: string[], section?: unknown) =>
  `/${kind === "practice" && section === PROBLEMS_SECTION ? "problems" : kind}/${slug.join("/")}`;
export const isProblemsPath = (path: string) => path === "/problems" || path.startsWith("/problems/");
