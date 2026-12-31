import { notFound } from "next/navigation";
import { PostAdminList } from "@/components/blog/PostAdminList";
import { contentFromDb } from "@/lib/content-source";
import { isAdminViewer } from "@/lib/server/auth";
import { adminPosts } from "@/lib/server/blog";

export const metadata = { title: "블로그 글 관리", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminBlogPage() {
  if (!(await isAdminViewer())) notFound();
  return <div className="index-page blog-page"><header className="page-title"><h1>블로그 글</h1><p>쓰는 글은 저절로 임시 저장되고, 발행해야 다른 사람에게 보입니다.</p></header>{contentFromDb() ? <PostAdminList posts={await adminPosts()} /> : <p>블로그는 DB 모드(CONTENT_SOURCE=db)에서만 쓸 수 있습니다.</p>}</div>;
}
