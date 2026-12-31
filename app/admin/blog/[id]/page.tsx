import { notFound } from "next/navigation";
import { PostEditor } from "@/components/blog/PostEditor";
import { contentFromDb } from "@/lib/content-source";
import { isAdminViewer } from "@/lib/server/auth";
import { adminPost } from "@/lib/server/blog";

export const metadata = { title: "글쓰기", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function WritePage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminViewer()) || !contentFromDb()) notFound();
  const post = await adminPost((await params).id);
  if (!post) notFound();
  return <PostEditor key={post.id} post={post} />;
}
