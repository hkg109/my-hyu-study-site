import { contentFromDb } from "@/lib/content-source";
import { adminGuard } from "@/lib/server/auth";
import type { ContentKind } from "@/types/content";

// A document's password, set from the site: an exam's, a lecture's (?kind=lectures, which locks it), or the
// shared default one (slug "default"). Stored as a hash, plus ciphertext so the admin can see it again.
// Only a signed-in admin gets the password back; changing it signs everyone out of that document.

type Params = { params: Promise<{ slug: string[] }> };
const noStore = { "Cache-Control": "no-store" };
const fileMode = () => Response.json({ error: "비밀번호는 DB 모드(CONTENT_SOURCE=db)에서 바꿀 수 있습니다." }, { status: 400 });
const kindOf = (request: Request): ContentKind => new URL(request.url).searchParams.get("kind") === "lectures" ? "lectures" : "practice";
const isDefault = (slug: string[]) => slug.length === 1 && slug[0] === "default";

export async function GET(request: Request, { params }: Params) {
  const refusal = await adminGuard(request);
  if (refusal) return refusal;
  if (!contentFromDb()) return fileMode();
  const { dbDocumentPasswordStatus } = await import("@/lib/server/content-admin");
  const status = await dbDocumentPasswordStatus(kindOf(request), (await params).slug);
  return status ? Response.json(status, { headers: noStore }) : Response.json({ error: "문서를 찾을 수 없습니다." }, { status: 404 });
}

export async function PUT(request: Request, { params }: Params) {
  const refusal = await adminGuard(request);
  if (refusal) return refusal;
  if (!contentFromDb()) return fileMode();
  let body: { password?: unknown };
  try { body = await request.json(); }
  catch { return Response.json({ error: "요청 내용을 읽을 수 없습니다." }, { status: 400 }); }
  if (typeof body.password !== "string") return Response.json({ error: "비밀번호를 입력해 주세요." }, { status: 400 });
  const { slug } = await params;
  const kind = kindOf(request);
  const admin = await import("@/lib/server/content-admin");
  const result = isDefault(slug) ? await admin.dbSetDefaultPassword(body.password) : await admin.dbSetDocumentPassword(kind, slug, body.password);
  if ("error" in result) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ saved: true, ...(!isDefault(slug) && await admin.dbDocumentPasswordStatus(kind, slug)) }, { headers: noStore });
}

/** Opens a locked lecture to everyone again. Exams always need a password. */
export async function DELETE(request: Request, { params }: Params) {
  const refusal = await adminGuard(request);
  if (refusal) return refusal;
  if (!contentFromDb()) return fileMode();
  if (kindOf(request) !== "lectures") return Response.json({ error: "족보는 비밀번호 없이 열 수 없습니다." }, { status: 400 });
  const { slug } = await params;
  const { dbDocumentPasswordStatus, dbUnlockLecture } = await import("@/lib/server/content-admin");
  const result = await dbUnlockLecture(slug);
  if ("error" in result) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ saved: true, ...await dbDocumentPasswordStatus("lectures", slug) }, { headers: noStore });
}
