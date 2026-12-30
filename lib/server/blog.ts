import "server-only";
import { revalidateTag } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { coverOf, EMPTY_DRAFT, readDraft, validPostSlug, type PostDraft, type PostMeta } from "@/lib/blog";
import { contentFromDb } from "@/lib/content-source";

// Blog posts in Supabase (table posts). Visitors' pages read only `live`, through the page cache; the admin
// functions below read and write `draft` uncached. Saving a draft refreshes nothing, so it costs no page renders.

const BLOG_TAG = "blog";

function client(init: RequestInit & { next?: { revalidate: number; tags: string[] } }) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("The blog needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, options) => fetch(input, { ...options, ...init }) } });
}
const reader = () => client({ next: { revalidate: 86400, tags: [BLOG_TAG] } });
const writer = () => client({ cache: "no-store" });

export async function publishedPosts(): Promise<PostMeta[]> {
  if (!contentFromDb()) return [];
  const { data, error } = await reader().from("posts").select("slug, published_at, title:live->>title, summary:live->>summary, tags:live->tags, cover:live->>cover").not("live", "is", null).order("published_at", { ascending: false });
  if (error) throw new Error(`posts: ${error.message}`);
  return data.map(row => ({ slug: row.slug, title: row.title, summary: row.summary, tags: (row.tags ?? []) as string[], cover: row.cover ?? undefined, publishedAt: row.published_at }));
}

export async function publishedPost(slug: string): Promise<(PostMeta & { id: string; body: string }) | undefined> {
  if (!contentFromDb() || !validPostSlug(slug)) return undefined;
  const { data, error } = await reader().from("posts").select("id, slug, published_at, live").eq("slug", slug).not("live", "is", null).maybeSingle();
  if (error) throw new Error(`post: ${error.message}`);
  const live = data?.live as (PostDraft & { cover?: string }) | undefined;
  return data && live ? { id: data.id, slug: data.slug, publishedAt: data.published_at, title: live.title, summary: live.summary, tags: live.tags, cover: live.cover, body: live.body } : undefined;
}

// ---------------------------------------------------------------------
// Admin. Every caller has already passed adminGuard or isAdminViewer.
// ---------------------------------------------------------------------

export interface AdminPost { id: string; slug: string | null; draft: PostDraft; revision: number; published: boolean; changed: boolean }
type Failure = { error: string; status: number };

const isId = (id: string) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);
const sameText = (draft: PostDraft, live: PostDraft | null) => Boolean(live && draft.title === live.title && draft.summary === live.summary && draft.body === live.body && draft.tags.join(",") === live.tags.join(","));

export async function adminPosts() {
  const { data, error } = await writer().from("posts").select("id, slug, updated_at, published_at, title:draft->>title, live_title:live->>title").order("updated_at", { ascending: false });
  if (error) throw new Error(`posts: ${error.message}`);
  return data.map(row => ({ id: row.id as string, slug: row.slug as string | null, title: row.title as string, updatedAt: row.updated_at as string, published: row.live_title !== null }));
}

export async function adminPost(id: string): Promise<AdminPost | undefined> {
  if (!isId(id)) return undefined;
  const { data, error } = await writer().from("posts").select("id, slug, draft, live, revision").eq("id", id).maybeSingle();
  if (error) throw new Error(`post: ${error.message}`);
  if (!data) return undefined;
  const draft = { ...EMPTY_DRAFT, ...data.draft as Partial<PostDraft> };
  return { id: data.id, slug: data.slug, draft, revision: data.revision, published: Boolean(data.live), changed: !sameText(draft, data.live as PostDraft | null) };
}

export async function createPost(): Promise<string> {
  const { data, error } = await writer().from("posts").insert({ draft: EMPTY_DRAFT }).select("id").single();
  if (error) throw new Error(`create post: ${error.message}`);
  return data.id;
}

/** Changes a post only if nobody saved it since the caller loaded `revision`. */
async function change(id: string, revision: number, values: Record<string, unknown>): Promise<{ revision: number } | Failure> {
  const { data, error } = await writer().from("posts").update({ ...values, revision: revision + 1, updated_at: new Date().toISOString() }).eq("id", id).eq("revision", revision).select("revision");
  if (error) return error.code === "23505" ? { error: "이미 쓰고 있는 주소입니다. 다른 주소를 적어 주세요.", status: 409 } : { error: "저장하지 못했습니다.", status: 500 };
  return data.length ? { revision: data[0].revision } : { error: "다른 창에서 먼저 고친 글입니다. 여기 내용을 복사해 두고 새로고침해 주세요.", status: 409 };
}

export async function savePost(id: string, revision: number, value: unknown) {
  const draft = readDraft(value);
  if ("error" in draft) return { error: draft.error, status: 400 };
  if (!isId(id)) return { error: "글을 찾을 수 없습니다.", status: 404 };
  return change(id, revision, { draft });
}

export async function publishPost(id: string, revision: number, slug: unknown): Promise<{ revision: number; slug: string } | Failure> {
  const post = await adminPost(id);
  if (!post) return { error: "글을 찾을 수 없습니다.", status: 404 };
  const { draft } = post;
  if (!draft.title.trim()) return { error: "제목을 적어 주세요.", status: 400 };
  if (!draft.body.trim()) return { error: "본문이 비어 있습니다.", status: 400 };
  // Links to a published post must keep working, so its address never changes again.
  const address = post.slug ?? slug;
  if (!validPostSlug(address)) return { error: "주소는 영어 소문자, 숫자, 하이픈(-)으로 80자까지 쓸 수 있습니다.", status: 400 };
  const { data } = await writer().from("posts").select("published_at").eq("id", id).maybeSingle();
  const result = await change(id, revision, { slug: address, live: { ...draft, cover: coverOf(draft.body) }, published_at: data?.published_at ?? new Date().toISOString() });
  if ("error" in result) return result;
  revalidateTag(BLOG_TAG, { expire: 0 });
  return { ...result, slug: address };
}

export async function unpublishPost(id: string, revision: number) {
  if (!isId(id)) return { error: "글을 찾을 수 없습니다.", status: 404 };
  const result = await change(id, revision, { live: null });
  if (!("error" in result)) revalidateTag(BLOG_TAG, { expire: 0 });
  return result;
}

export async function deletePost(id: string) {
  if (!isId(id)) return false;
  const { error, count } = await writer().from("posts").delete({ count: "exact" }).eq("id", id);
  if (error) throw new Error(`delete post: ${error.message}`);
  revalidateTag(BLOG_TAG, { expire: 0 });
  return Boolean(count);
}

// shortcut: photos of deleted posts stay in storage; clean them up when the 1 GB free plan gets tight.
export async function uploadPhoto(bytes: ArrayBuffer, type: "image/webp" | "image/gif") {
  const storage = writer().storage.from("materials");
  const path = `blog/${crypto.randomUUID()}.${type === "image/gif" ? "gif" : "webp"}`;
  const { error } = await storage.upload(path, bytes, { contentType: type, cacheControl: "31536000" });
  if (error) throw new Error(`photo: ${error.message}`);
  return storage.getPublicUrl(path).data.publicUrl;
}
