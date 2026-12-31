"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useFeedback } from "@/components/ui/Feedback";
import { postDate } from "@/lib/blog";

interface Row { id: string; title: string; slug: string | null; updatedAt: string; published: boolean }

export function PostAdminList({ posts }: { posts: Row[] }) {
  const router = useRouter();
  const { toast, confirm } = useFeedback();
  const [pending, setPending] = useState(false);
  const request = async (path: string, method: "POST" | "DELETE") => {
    setPending(true);
    try {
      const response = await fetch(path, { method });
      const result = await response.json().catch(() => ({})) as { id?: string; error?: string };
      if (response.ok) return result;
      toast({ message: result.error ?? "처리하지 못했습니다.", tone: "error" });
    } catch { toast({ message: "처리하지 못했습니다. 연결을 확인해 주세요.", tone: "error" }); }
    finally { setPending(false); }
  };
  const create = async () => { const result = await request("/api/admin/blog", "POST"); if (result?.id) router.push(`/admin/blog/${result.id}`); };
  const remove = async (post: Row) => {
    if (!(await confirm({ title: `‘${post.title || "제목 없는 글"}’을(를) 삭제할까요?`, description: "삭제한 글은 복구할 수 없습니다.", confirmLabel: "글 삭제", danger: true }))) return;
    if (await request(`/api/admin/blog/${post.id}`, "DELETE")) { toast({ message: "글을 삭제했습니다." }); router.refresh(); }
  };
  return <>
    <button type="button" className="button primary" disabled={pending} onClick={() => void create()}><Plus />새 글 쓰기</button>
    {posts.length ? <ul className="post-admin-list">{posts.map(post => <li key={post.id}>
      <Link prefetch={false} href={`/admin/blog/${post.id}`}><strong>{post.title || "제목 없는 글"}</strong><span className="meta">{post.published ? "발행됨" : "비공개"} · {postDate(post.updatedAt)}에 고침</span></Link>
      <button type="button" className="icon-button" disabled={pending} aria-label={`${post.title || "제목 없는 글"} 삭제`} onClick={() => void remove(post)}><Trash2 /></button>
    </li>)}</ul> : <div className="empty-state">아직 쓴 글이 없습니다.</div>}
  </>;
}
