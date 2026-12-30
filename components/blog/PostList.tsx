"use client";

import Link from "next/link";
import { useState } from "react";
import { postDate, type PostMeta } from "@/lib/blog";

export function PostList({ posts }: { posts: PostMeta[] }) {
  const [tag, setTag] = useState<string>();
  const tags = [...new Set(posts.flatMap(post => post.tags))];
  const shown = tag ? posts.filter(post => post.tags.includes(tag)) : posts;
  return <>
    {tags.length > 0 && <div className="post-tags" role="group" aria-label="태그로 거르기">
      <button type="button" aria-pressed={!tag} onClick={() => setTag(undefined)}>전체 {posts.length}</button>
      {tags.map(name => <button type="button" key={name} aria-pressed={tag === name} onClick={() => setTag(name)}>#{name}</button>)}
    </div>}
    <ul className="post-list">{shown.map(post => <li key={post.slug}><Link prefetch={false} href={`/blog/${post.slug}`}>
      <div><h2>{post.title}</h2>{post.summary && <p>{post.summary}</p>}<span className="meta">{[postDate(post.publishedAt), ...post.tags.map(name => `#${name}`)].join(" · ")}</span></div>
      {/* Photos are already shrunk to WebP when they are added. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {post.cover && <img src={post.cover} alt="" loading="lazy" decoding="async" />}
    </Link></li>)}</ul>
  </>;
}
