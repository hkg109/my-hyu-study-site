import { MAX_PHOTO_BYTES } from "@/lib/blog";
import { contentFromDb } from "@/lib/content-source";
import { adminGuard } from "@/lib/server/auth";
import { uploadPhoto } from "@/lib/server/blog";

// One photo as the request body. The browser has already shrunk it to WebP (GIFs stay as they are).
export async function POST(request: Request) {
  const refusal = await adminGuard(request);
  if (refusal) return refusal;
  if (!contentFromDb()) return Response.json({ error: "블로그는 DB 모드(CONTENT_SOURCE=db)에서만 쓸 수 있습니다." }, { status: 400 });
  if (Number(request.headers.get("content-length")) > MAX_PHOTO_BYTES) return Response.json({ error: "사진 하나는 4MB 이하여야 합니다." }, { status: 413 });
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > MAX_PHOTO_BYTES) return Response.json({ error: "사진 하나는 4MB 이하여야 합니다." }, { status: 413 });
  // The bucket is public, so the file itself decides its type, not the header.
  const head = Buffer.from(bytes.slice(0, 12)).toString("latin1");
  const type = head.startsWith("RIFF") && head.endsWith("WEBP") ? "image/webp" : /^GIF8[79]a/.test(head) ? "image/gif" : undefined;
  if (!type) return Response.json({ error: "사진 파일이 아닙니다." }, { status: 400 });
  try { return Response.json({ url: await uploadPhoto(bytes, type) }); }
  catch (error) {
    console.error("Failed to upload photo:", error instanceof Error ? error.message : error);
    return Response.json({ error: "사진을 올리지 못했습니다." }, { status: 500 });
  }
}
