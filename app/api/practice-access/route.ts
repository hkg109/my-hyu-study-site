import { getDocument } from "@/lib/content";
import { lockedViewPath, practiceCookieName, PRACTICE_COOKIE_MAX_AGE, safePracticePath } from "@/lib/access";
import { documentLockFor, isPracticePassword, practiceCookieValue } from "@/lib/server/auth";

const redirect = (request: Request, path: string) => Response.redirect(new URL(path, request.url), 303);

// Unlocks one exam or one locked lecture. A lecture's cookie and page live at its /locked/… view.
export async function POST(request: Request) {
  const form = await request.formData().catch(() => undefined);
  const password = String(form?.get("password") ?? "");
  const next = safePracticePath(String(form?.get("next") ?? ""));
  const [, section, ...slug] = next.split("/");
  const kind = section === "lectures" ? "lectures" : "practice";
  const doc = await getDocument(kind, slug);
  if (!doc || (kind === "lectures" && !doc.locked)) return redirect(request, doc?.path ?? "/practice");
  const viewPath = kind === "lectures" ? lockedViewPath(doc.path) : doc.path;
  // A document whose password or AUTH_SECRET is missing stays locked; the unlock page explains that.
  const lock = await documentLockFor(kind, slug, viewPath);
  if (!lock.ok) return redirect(request, `/unlock?next=${encodeURIComponent(doc.path)}`);

  if (!password || !(await isPracticePassword(lock, password))) {
    // A short delay makes guessing the password one attempt at a time slower.
    await new Promise(resolve => setTimeout(resolve, 600));
    return redirect(request, `/unlock?next=${encodeURIComponent(doc.path)}&error=1`);
  }

  const response = redirect(request, viewPath);
  const headers = new Headers(response.headers);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  headers.append("Set-Cookie", `${practiceCookieName(viewPath)}=${practiceCookieValue(lock.credential)}; Path=${viewPath}; Max-Age=${PRACTICE_COOKIE_MAX_AGE}; HttpOnly; SameSite=Lax${secure}`);
  return new Response(null, { status: 303, headers });
}
