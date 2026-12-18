import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE_NAME, hasPracticeAccess, practiceCookieName } from "@/lib/access";
import { documentLockFor, isAdminCookie } from "@/lib/server/auth";

// Exams, 문제 sets and locked lectures are checked here, before the cache, so their pages can be rendered once
// and served from the cache instead of re-rendering the markdown on every visit (Vercel Active CPU).
// The pages themselves no longer read cookies: every request for them must pass through this check.
export async function proxy(request: NextRequest) {
  // The dev server renders every request anyway; only the deployment relies on this gate.
  if (process.env.NODE_ENV === "development") return NextResponse.next();
  const path = request.nextUrl.pathname;
  const [, section, ...slug] = path.split("/");
  // A subject's exam list (/practice/grade/semester/subject) is not locked; its page redirects to the subject.
  if (slug.length < 4) return NextResponse.next();
  if (isAdminCookie(request.cookies.get(ADMIN_COOKIE_NAME)?.value)) return NextResponse.next();
  const kind = section === "locked" ? "lectures" : "practice";
  const lock = await documentLockFor(kind, slug, path);
  if (lock.ok && hasPracticeAccess(lock.credential, request.cookies.get(practiceCookieName(path))?.value)) return NextResponse.next();
  // The unlock page finds the document (or sends the visitor to the list) and says whether it can be opened.
  const documentPath = section === "locked" ? `/lectures/${slug.join("/")}` : path;
  return NextResponse.redirect(new URL(`/unlock?next=${encodeURIComponent(documentPath)}`, request.url));
}

export const config = { matcher: ["/practice/:path+", "/problems/:path+", "/locked/:path+"] };
