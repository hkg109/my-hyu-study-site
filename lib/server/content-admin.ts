import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import type { ContentKind } from "@/types/content";
import { documentViewPath } from "@/lib/access-paths";
import { CONTENT_TAG } from "./content-db";
import { openPassword, sealPassword } from "./auth";

// Admin writes and password checks against Supabase (CONTENT_SOURCE=db). Every caller has already
// passed adminGuard (or, for exam passwords, is checking a visitor's typed password). Reads here are
// never cached: they must see the latest saved content and the current password hash.

type Slug = [string, string, string, string];

function client() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("CONTENT_SOURCE=db needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) } });
}

const validSlug = (slug: string[]): slug is Slug => slug.length === 4 && slug.every(part => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(part));

/** Refreshes every page that shows content: static pages re-render on their next request. */
export function refreshContent() {
  revalidateTag(CONTENT_TAG, { expire: 0 });
  revalidatePath("/", "layout");
}

async function findDocument(kind: ContentKind, slug: string[]) {
  if (!validSlug(slug)) return undefined;
  const [grade_id, semester_id, subject_id, docSlug] = slug;
  const { data, error } = await client().from("documents")
    .select("id, title, description, access_key, published")
    .match({ kind, grade_id, semester_id, subject_id, slug: docSlug })
    .maybeSingle();
  if (error) throw new Error(`document lookup: ${error.message}`);
  return data ?? undefined;
}

// ---------------------------------------------------------------------
// Passwords (exams and locked lectures)
// ---------------------------------------------------------------------

// An exam without a key opens with the shared 'default' password; a lecture without a key is open to everyone.
const lockKey = (kind: ContentKind, accessKey: string | null) => kind === "practice" ? accessKey ?? "default" : accessKey ?? undefined;

/** A document's own password key: one per document, so changing it never affects another. */
const ownKey = (kind: ContentKind, documentId: string) => `${kind === "practice" ? "exam" : "lecture"}-${documentId}`;

/** The stored hash that signs a document's cookie, or undefined when it can't be opened (or a lecture isn't locked). */
export async function dbDocumentLock(kind: ContentKind, slug: string[]) {
  const doc = await findDocument(kind, slug);
  const key = doc?.published ? lockKey(kind, doc.access_key) : undefined;
  if (!doc || !key) return undefined;
  const { data } = await client().from("practice_keys").select("password_hash, locked").eq("key", key).maybeSingle();
  // A locked key has no password anyone knows: the document reads as "can't be opened right now".
  return data && !data.locked ? { documentId: doc.id, accessKey: doc.access_key ?? undefined, passwordHash: data.password_hash } : undefined;
}

export async function dbVerifyDocumentPassword(documentId: string, password: string) {
  const { data, error } = await client().rpc("verify_document_password", { p_document_id: documentId, p_password: password });
  return !error && data === true;
}

async function readKeys(keys: string[]) {
  const { data, error } = keys.length ? await client().from("practice_keys").select("key, locked, password_cipher").in("key", keys) : { data: [], error: null };
  if (error) throw new Error(`password keys: ${error.message}`);
  return new Map((data ?? []).map(row => [row.key, { set: !row.locked, password: row.locked ? null : openPassword(row.password_cipher) ?? null }]));
}

export type PasswordStatus = { open: boolean; own: boolean; set: boolean; password: string | null };

/**
 * open: a lecture without a password. own: the document has its own password. set: it can be opened with one.
 * password: the plain password for the admin, or null when it was set before passwords were kept (set it again to see it).
 */
export async function dbDocumentPasswordStatus(kind: ContentKind, slug: string[]): Promise<PasswordStatus | undefined> {
  const doc = await findDocument(kind, slug);
  if (!doc) return undefined;
  const key = lockKey(kind, doc.access_key);
  if (!key) return { open: true, own: false, set: false, password: null };
  const stored = (await readKeys([key])).get(key);
  return { open: false, own: key === ownKey(kind, doc.id), set: Boolean(stored?.set), password: stored?.password ?? null };
}

async function savePassword(key: string, password: string): Promise<{ error: string; status: number } | undefined> {
  if (password.length < 4 || password.length > 100) return { error: "비밀번호는 4~100자로 입력해 주세요.", status: 400 };
  const { error } = await client().rpc("set_practice_password", { p_key: key, p_password: password, p_cipher: sealPassword(password) });
  return error ? { error: "비밀번호를 저장하지 못했습니다.", status: 500 } : undefined;
}

/** Sets a document's own password (a hash, plus ciphertext for the admin list) and points it at it. Locks a lecture. */
export async function dbSetDocumentPassword(kind: ContentKind, slug: string[], password: string): Promise<{ saved: true } | { error: string; status: number }> {
  const doc = await findDocument(kind, slug);
  if (!doc) return { error: "문서를 찾을 수 없습니다.", status: 404 };
  const key = ownKey(kind, doc.id);
  const failed = await savePassword(key, password);
  if (failed) return failed;
  if (doc.access_key !== key) {
    const { error } = await client().from("documents").update({ access_key: key }).eq("id", doc.id);
    if (error) return { error: "비밀번호를 연결하지 못했습니다.", status: 500 };
  }
  refreshContent();
  return { saved: true as const };
}

export const dbSetExamPassword = (slug: string[], password: string) => dbSetDocumentPassword("practice", slug, password);

/** The shared password every exam without its own opens with. */
export async function dbSetDefaultPassword(password: string): Promise<{ saved: true } | { error: string; status: number }> {
  const failed = await savePassword("default", password);
  if (failed) return failed;
  refreshContent();
  return { saved: true as const };
}

/** Makes a locked lecture public again and forgets its password. Exams can't be opened up this way. */
export async function dbUnlockLecture(slug: string[]): Promise<{ saved: true } | { error: string; status: number }> {
  const doc = await findDocument("lectures", slug);
  if (!doc) return { error: "강의를 찾을 수 없습니다.", status: 404 };
  if (doc.access_key) {
    const db = client();
    const { error } = await db.from("documents").update({ access_key: null }).eq("id", doc.id);
    if (error) return { error: "잠금을 풀지 못했습니다.", status: 500 };
    if (doc.access_key === ownKey("lectures", doc.id)) await db.from("practice_keys").delete().eq("key", doc.access_key);
  }
  refreshContent();
  return { saved: true as const };
}

export type PasswordRow = {
  kind: ContentKind; slug: string[]; path: string; title: string; published: boolean;
  /** own: its own password. default: the shared default password. shared: an older key shared by name (key). */
  mode: "own" | "default" | "shared"; key: string; set: boolean; password: string | null;
};

/** Every exam and every locked lecture with its password, for the admin list. Includes drafts. */
export async function dbPasswordList() {
  const { data, error } = await client().from("documents")
    .select("id, kind, grade_id, semester_id, subject_id, slug, title, sort, access_key, published, meta")
    .or("kind.eq.practice,access_key.not.is.null");
  if (error) throw new Error(`password list: ${error.message}`);
  const docs = (data ?? []).flatMap(doc => {
    const kind = doc.kind as ContentKind;
    const key = lockKey(kind, doc.access_key);
    return key ? [{ doc, kind, key }] : [];
  });
  const keys = await readKeys([...new Set(["default", ...docs.map(item => item.key)])]);
  const rows: PasswordRow[] = docs.map(({ doc, kind, key }) => {
    const slug = [doc.grade_id, doc.semester_id, doc.subject_id, doc.slug];
    return {
      kind, slug, path: documentViewPath(kind, slug, (doc.meta as { section?: unknown } | null)?.section), title: doc.title, published: doc.published,
      mode: key === ownKey(kind, doc.id) ? "own" : key === "default" ? "default" : "shared",
      key, set: Boolean(keys.get(key)?.set), password: keys.get(key)?.password ?? null,
    };
  });
  const fallback = keys.get("default");
  return { defaultPassword: { set: Boolean(fallback?.set), password: fallback?.password ?? null }, rows };
}

// ---------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------

export async function dbDocumentSource(kind: ContentKind, slug: string[]) {
  const doc = await findDocument(kind, slug);
  if (!doc) return undefined;
  const { data } = await client().from("document_bodies").select("body").eq("document_id", doc.id).maybeSingle();
  return { content: data?.body ?? "", title: doc.title, description: doc.description };
}

export async function dbSaveDocument(kind: ContentKind, slug: string[], change: { content: string } | { title: string; description?: string }) {
  const doc = await findDocument(kind, slug);
  if (!doc) return false;
  const db = client();
  const { error } = "content" in change
    ? await db.from("document_bodies").upsert({ document_id: doc.id, body: change.content })
    : await db.from("documents").update({ title: change.title, ...(change.description !== undefined && { description: change.description }) }).eq("id", doc.id);
  if (error) throw new Error(`save: ${error.message}`);
  refreshContent();
  return true;
}

export async function dbDeleteDocument(kind: ContentKind, slug: string[]) {
  const doc = await findDocument(kind, slug);
  if (!doc) return false;
  const { error } = await client().from("documents").delete().eq("id", doc.id);
  if (error) throw new Error(`delete: ${error.message}`);
  refreshContent();
  return true;
}

/** Next free order and slug in a subject, counting drafts too, so numbers are never reused. */
export async function dbNextSlot(kind: ContentKind, gradeId: string, semesterId: string, subjectId: string) {
  const prefix = kind === "practice" ? "exam" : "lecture";
  const { data, error } = await client().from("documents").select("slug, sort").match({ kind, grade_id: gradeId, semester_id: semesterId, subject_id: subjectId });
  if (error) throw new Error(`slot: ${error.message}`);
  const numbers = (data ?? []).flatMap(d => [d.sort, Number(new RegExp(`^${prefix}-(\\d+)$`).exec(d.slug)?.[1] ?? NaN)]).filter(Number.isInteger);
  const order = Math.max(0, ...numbers) + 1;
  return { order, slug: `${prefix}-${String(order).padStart(2, "0")}` };
}

/** Moves every document at `order` or later in a subject back by one, so `order` is free.
 *  Last first, one row at a time, so the (subject, sort) unique constraint never sees two rows on one number. */
export async function dbMakeRoom(kind: ContentKind, gradeId: string, semesterId: string, subjectId: string, order: number) {
  const db = client();
  const { data, error } = await db.from("documents").select("id, sort").match({ kind, grade_id: gradeId, semester_id: semesterId, subject_id: subjectId }).gte("sort", order).order("sort", { ascending: false });
  if (error) throw new Error(`reorder: ${error.message}`);
  if (!data?.some(row => row.sort === order)) return;
  for (const row of data ?? []) {
    const moved = await db.from("documents").update({ sort: row.sort + 1 }).eq("id", row.id);
    if (moved.error) throw new Error(`reorder: ${moved.error.message}`);
  }
}

export interface NewDocument {
  kind: ContentKind; gradeId: string; semesterId: string; subjectId: string;
  slug: string; order: number; title: string; description?: string; body: string;
  meta?: Record<string, unknown>; format?: "md" | "mdx"; accessKey?: string; published?: boolean;
}

/** Creates or (with overwrite) replaces one document and its body. Returns the page path. */
export async function dbUpsertDocument(doc: NewDocument, { overwrite = false } = {}) {
  const db = client();
  const row = {
    kind: doc.kind, grade_id: doc.gradeId, semester_id: doc.semesterId, subject_id: doc.subjectId,
    slug: doc.slug, sort: doc.order, title: doc.title, description: doc.description ?? "",
    meta: doc.meta ?? {}, format: doc.format ?? "md",
    // A lecture keeps its lock when it is overwritten; new lectures start open (the column defaults to null).
    ...(doc.kind === "practice" && { access_key: doc.accessKey ?? null }),
    published: doc.published ?? true,
  };
  const query = overwrite
    ? db.from("documents").upsert(row, { onConflict: "kind,grade_id,semester_id,subject_id,slug" })
    : db.from("documents").insert(row);
  const { data, error } = await query.select("id").single();
  if (error) return { error: error.code === "23505" ? "같은 이름이나 순서의 문서가 이미 있습니다." : `문서를 저장하지 못했습니다: ${error.message}` };
  const body = await db.from("document_bodies").upsert({ document_id: data.id, body: doc.body });
  if (body.error) return { error: `본문을 저장하지 못했습니다: ${body.error.message}` };
  refreshContent();
  return { path: documentViewPath(doc.kind, [doc.gradeId, doc.semesterId, doc.subjectId, doc.slug], doc.meta?.section) };
}

export async function dbDocumentExists(kind: ContentKind, gradeId: string, semesterId: string, subjectId: string, slug: string) {
  return Boolean(await findDocument(kind, [gradeId, semesterId, subjectId, slug]));
}

// ---------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------

type Level = "grade" | "semester" | "subject";
const table = { grade: "grades", semester: "semesters", subject: "subjects" } as const;

export async function dbCatalogChange(action: "add" | "rename" | "delete", level: Level, ids: { gradeId?: string; semesterId?: string; subjectId?: string }, name?: string) {
  const db = client();
  const where = level === "grade" ? { id: ids.gradeId } : level === "semester" ? { grade_id: ids.gradeId, id: ids.semesterId } : { grade_id: ids.gradeId, semester_id: ids.semesterId, id: ids.subjectId };
  if (action === "delete") {
    if (level === "subject") {
      const { count } = await db.from("documents").select("id", { count: "exact", head: true }).match({ grade_id: ids.gradeId, semester_id: ids.semesterId, subject_id: ids.subjectId });
      if (count) return { error: "강의 노트 또는 족보가 남아 있는 과목은 삭제할 수 없습니다.", status: 409 };
    }
    const { error, count } = await db.from(table[level]).delete({ count: "exact" }).match(where);
    if (error) return { error: error.code === "23503" ? "하위 분류가 남아 있어 삭제할 수 없습니다. 하위 분류를 먼저 삭제해 주세요." : "삭제하지 못했습니다.", status: 409 };
    if (!count) return { error: "삭제할 분류를 찾을 수 없습니다.", status: 404 };
  } else if (action === "rename") {
    const { error, count } = await db.from(table[level]).update({ name }, { count: "exact" }).match(where);
    if (error || !count) return { error: "수정할 분류를 찾을 수 없습니다.", status: 404 };
  } else {
    const parent = level === "grade" ? {} : level === "semester" ? { grade_id: ids.gradeId } : { grade_id: ids.gradeId, semester_id: ids.semesterId };
    const { data: siblings } = await db.from(table[level]).select("name, sort").match(parent);
    if ((siblings ?? []).some(s => s.name.localeCompare(name ?? "", "ko", { sensitivity: "base" }) === 0)) return { error: "같은 이름의 분류가 있습니다.", status: 409 };
    const sort = Math.max(0, ...(siblings ?? []).map(s => s.sort)) + 1;
    const { error } = await db.from(table[level]).insert({ ...parent, id: `${level}-${Date.now().toString(36)}`, name, sort });
    if (error) return { error: error.code === "23503" ? "상위 분류를 찾을 수 없습니다." : "추가하지 못했습니다.", status: 404 };
  }
  refreshContent();
  return { saved: true as const };
}
