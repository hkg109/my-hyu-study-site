// A locked lecture is served from /locked/… so its /lectures/… page can stay static (it only redirects).
// Exams are always rendered per request, so they keep their own path. Safe to import from client code.
export const lockedViewPath = (documentPath: string) => documentPath.replace(/^\/lectures\//, "/locked/");
