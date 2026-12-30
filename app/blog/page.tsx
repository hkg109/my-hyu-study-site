import type { Metadata } from "next";
import { PostList } from "@/components/blog/PostList";
import { Footer } from "@/components/layout/Footer";
import { publishedPosts } from "@/lib/server/blog";

export const metadata: Metadata = { title: "블로그", description: "만들고 배우면서 남기는 기술 기록입니다." };

export default async function BlogPage() {
  const posts = await publishedPosts();
  return <div className="index-page blog-page"><header className="page-title"><h1>블로그</h1><p>만들고 배우면서 남기는 기술 기록입니다.</p></header>{posts.length ? <PostList posts={posts} /> : <div className="empty-state">아직 올린 글이 없습니다.</div>}<Footer /></div>;
}
