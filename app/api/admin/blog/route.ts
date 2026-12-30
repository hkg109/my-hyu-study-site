import { contentFromDb } from "@/lib/content-source";
import { adminGuard } from "@/lib/server/auth";
import { createPost } from "@/lib/server/blog";

export async function POST(request: Request) {
  const refusal = await adminGuard(request);
  if (refusal) return refusal;
  if (!contentFromDb()) return Response.json({ error: "블로그는 DB 모드(CONTENT_SOURCE=db)에서만 쓸 수 있습니다." }, { status: 400 });
  try { return Response.json({ id: await createPost() }); }
  catch (error) {
    console.error("Failed to create post:", error instanceof Error ? error.message : error);
    return Response.json({ error: "새 글을 만들지 못했습니다." }, { status: 500 });
  }
}
