import { adminGuard } from "@/lib/server/auth";
import { deletePost, publishPost, savePost, unpublishPost } from "@/lib/server/blog";

type Context = { params: Promise<{ id: string }> };
type Body = { revision?: unknown; draft?: unknown; action?: unknown; slug?: unknown };

const failed = (error: unknown) => {
  console.error("Blog admin request failed:", error instanceof Error ? error.message : error);
  return Response.json({ error: "저장하지 못했습니다." }, { status: 500 });
};
const answer = (result: { error: string; status: number } | object) => "error" in result && "status" in result ? Response.json({ error: result.error }, { status: result.status as number }) : Response.json(result);

async function readBody(request: Request): Promise<(Body & { revision: number }) | undefined> {
  const body = await request.json().catch(() => undefined) as Body | undefined;
  return body && Number.isInteger(body.revision) ? body as Body & { revision: number } : undefined;
}

/** Saves the draft; what visitors see doesn't change. */
export async function PUT(request: Request, { params }: Context) {
  const refusal = await adminGuard(request);
  if (refusal) return refusal;
  const body = await readBody(request);
  if (!body) return Response.json({ error: "요청 내용을 읽을 수 없습니다." }, { status: 400 });
  try { return answer(await savePost((await params).id, body.revision, body.draft)); } catch (error) { return failed(error); }
}

export async function POST(request: Request, { params }: Context) {
  const refusal = await adminGuard(request);
  if (refusal) return refusal;
  const body = await readBody(request);
  if (!body || (body.action !== "publish" && body.action !== "unpublish")) return Response.json({ error: "요청 내용을 읽을 수 없습니다." }, { status: 400 });
  const { id } = await params;
  try { return answer(body.action === "publish" ? await publishPost(id, body.revision, body.slug) : await unpublishPost(id, body.revision)); } catch (error) { return failed(error); }
}

export async function DELETE(request: Request, { params }: Context) {
  const refusal = await adminGuard(request);
  if (refusal) return refusal;
  try { return await deletePost((await params).id) ? Response.json({ deleted: true }) : Response.json({ error: "글을 찾을 수 없습니다." }, { status: 404 }); } catch (error) { return failed(error); }
}
