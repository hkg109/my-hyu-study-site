import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { EditPostLink } from "@/components/blog/EditPostLink";
import { Footer } from "@/components/layout/Footer";
import { postDate } from "@/lib/blog";
import { renderMDX } from "@/lib/mdx";
import { publishedPost, publishedPosts } from "@/lib/server/blog";

interface Props { params: Promise<{ slug: string }> }
export const dynamicParams = true;
export const generateStaticParams = async () => (await publishedPosts()).map(post => ({ slug: post.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await publishedPost((await params).slug);
  if (!post) notFound();
  const description = post.summary || undefined;
  return { title: post.title, description, openGraph: { type: "article", title: post.title, description, publishedTime: post.publishedAt, tags: post.tags, ...(post.cover && { images: [post.cover] }) } };
}

export default async function PostPage({ params }: Props) {
  const post = await publishedPost((await params).slug);
  if (!post) notFound();
  const { content } = await renderMDX(post.body, "md", { photos: true });
  return <div className="index-page"><article className="post-page">
    <Link prefetch={false} href="/blog" className="text-link"><ArrowLeft />블로그</Link>
    <header><h1>{post.title}</h1><div className="post-meta"><span className="meta">{[postDate(post.publishedAt), ...post.tags.map(tag => `#${tag}`)].join(" · ")}</span><EditPostLink id={post.id} /></div></header>
    <div className="prose">{content}</div>
  </article><Footer /></div>;
}
