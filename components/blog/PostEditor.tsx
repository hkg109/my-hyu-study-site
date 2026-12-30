"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ExternalLink, ImagePlus, Send } from "lucide-react";
import { Banner } from "@/components/ui/Banner";
import { useFeedback } from "@/components/ui/Feedback";
import { Field } from "@/components/ui/Field";
import { Popover } from "@/components/ui/Popover";
import { parseTags, suggestSlug, withoutPendingPhotos, type PostDraft } from "@/lib/blog";
import type { AdminPost } from "@/lib/server/blog";
import "./post-editor.css";

type Status = "saved" | "saving" | "error";
type Editor = ReturnType<typeof import("./editor").createPostEditor>;

/** Writes one post. Everything typed is saved as the draft; visitors see it only after 발행. */
export function PostEditor({ post }: { post: AdminPost }) {
  const router = useRouter();
  const { toast, confirm } = useFeedback();
  const [title, setTitle] = useState(post.draft.title);
  const [summary, setSummary] = useState(post.draft.summary);
  const [tags, setTags] = useState(post.draft.tags.join(", "));
  const [slug, setSlug] = useState(post.slug ?? "");
  const [published, setPublished] = useState(post.published);
  const [changed, setChanged] = useState(post.changed);
  const [status, setStatus] = useState<Status>("saved");
  const [error, setError] = useState<string>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const draft = useRef<PostDraft>(post.draft);
  const revision = useRef(post.revision);
  const sent = useRef(JSON.stringify(post.draft));
  const dirty = useRef(false);
  const saving = useRef<Promise<boolean>>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const root = useRef<HTMLDivElement>(null);
  const editor = useRef<Editor>(undefined);

  /** Saves until nothing is left to save. One request at a time, so an older text never lands after a newer one. */
  const save = useCallback((): Promise<boolean> => {
    clearTimeout(timer.current);
    return saving.current ??= (async () => {
      try {
        while (dirty.current) {
          dirty.current = false;
          if (editor.current) draft.current = { ...draft.current, body: withoutPendingPhotos(editor.current.getMarkdown()) };
          const text = JSON.stringify(draft.current);
          if (text === sent.current) continue;
          setChanged(true); setStatus("saving");
          const response = await fetch(`/api/admin/blog/${post.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: `{"revision":${revision.current},"draft":${text}}` });
          const result = await response.json().catch(() => ({})) as { revision?: number; error?: string };
          if (!response.ok || !result.revision) throw new Error(result.error ?? "저장하지 못했습니다.");
          revision.current = result.revision; sent.current = text;
        }
        setStatus("saved"); setError(undefined);
        return true;
      } catch (failure) {
        dirty.current = true;
        setStatus("error");
        setError(failure instanceof Error && !(failure instanceof TypeError) ? failure.message : "저장하지 못했습니다. 연결을 확인해 주세요.");
        return false;
      } finally { saving.current = undefined; }
    })();
  }, [post.id]);

  const edit = useCallback((next: Partial<PostDraft> = {}) => {
    draft.current = { ...draft.current, ...next };
    dirty.current = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), 1000);
  }, [save]);

  useEffect(() => {
    let cancelled = false;
    // Each run owns its element, so a second run (React's development check) never shares one with the first.
    const holder = document.createElement("div");
    root.current!.append(holder);
    const ready = import("./editor").then(async ({ createPostEditor }) => {
      if (cancelled) return undefined;
      const created = createPostEditor({
        root: holder, markdown: draft.current.body, dark: document.documentElement.classList.contains("dark"),
        onChange: () => edit(), onError: message => toast({ message, tone: "error" }),
      });
      await created.create();
      editor.current = created;
      return created;
    }).catch(failure => { console.error(failure); if (!cancelled) setLoadFailed(true); return undefined; });
    return () => {
      cancelled = true;
      if (editor.current) draft.current = { ...draft.current, body: withoutPendingPhotos(editor.current.getMarkdown()) };
      editor.current = undefined;
      void ready.then(created => created?.destroy()).finally(() => holder.remove());
    };
    // The editor keeps its own text; it is made once per post.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.id]);

  useEffect(() => {
    const leave = (event: BeforeUnloadEvent) => { if (dirty.current || saving.current) { void save(); event.preventDefault(); } };
    const key = (event: KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") { event.preventDefault(); void save(); } };
    window.addEventListener("beforeunload", leave);
    window.addEventListener("keydown", key);
    // Leaving through a link inside the site doesn't fire beforeunload.
    return () => { window.removeEventListener("beforeunload", leave); window.removeEventListener("keydown", key); if (dirty.current) void save(); };
  }, [save]);

  const send = async (action: "publish" | "unpublish") => {
    if (document.querySelector(".photo.uploading")) { toast({ message: "사진을 올리는 중입니다. 다 올라간 뒤에 다시 눌러 주세요.", tone: "error" }); return; }
    setPublishing(true);
    try {
      if (!(await save())) return;
      const response = await fetch(`/api/admin/blog/${post.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, revision: revision.current, slug: slug.trim() || suggestSlug(title) }) });
      const result = await response.json().catch(() => ({})) as { revision?: number; slug?: string; error?: string };
      if (!response.ok || !result.revision) { toast({ message: result.error ?? "발행하지 못했습니다.", tone: "error" }); return; }
      revision.current = result.revision;
      if (result.slug) setSlug(result.slug);
      setPublished(action === "publish"); setChanged(action !== "publish" || dirty.current);
      toast({ message: action === "publish" ? "발행했습니다." : "비공개로 바꿨습니다." });
      router.refresh();
    } catch { toast({ message: "발행하지 못했습니다. 연결을 확인해 주세요.", tone: "error" }); }
    finally { setPublishing(false); }
  };

  const unpublish = async () => {
    if (await confirm({ title: "글을 비공개로 바꿀까요?", description: "블로그에서 사라지고, 쓴 내용은 그대로 남습니다.", confirmLabel: "비공개로 바꾸기" })) await send("unpublish");
  };

  const addPhoto = async () => {
    const created = editor.current;
    if (!created) return;
    const { pickPhotos } = await import("./photos");
    created.editor.action(ctx => pickPhotos(ctx, message => toast({ message, tone: "error" })));
  };

  return <div className="post-editor">
    <div className="post-editor-bar">
      <Link href="/admin/blog" className="text-link"><ArrowLeft />글 목록</Link>
      <span className={`post-editor-status ${status}`} role="status">{status === "saving" ? "저장 중…" : status === "error" ? "저장 실패" : published ? changed ? "임시 저장됨 · 고친 내용은 아직 발행 전" : "발행됨" : "임시 저장됨 · 비공개"}</span>
      <div>
        <button type="button" className="button" onClick={() => void addPhoto()}><ImagePlus />사진</button>
        {published && <Link href={`/blog/${slug}`} className="button"><ExternalLink />글 보기</Link>}
        <Popover trigger={<><Send />{published ? "다시 발행" : "발행"}</>} triggerClassName="button primary" className="form">
          <Field label="요약" help="글 목록과 공유 미리보기에 보입니다.">{control => <textarea {...control} rows={3} maxLength={300} value={summary} onChange={event => { setSummary(event.target.value); edit({ summary: event.target.value }); }} />}</Field>
          <Field label="글 주소" help={post.slug || published ? "발행한 글의 주소는 바꿀 수 없습니다." : `비워 두면 ${suggestSlug(title)}`}>{control => <input {...control} value={slug} disabled={Boolean(post.slug) || published} maxLength={80} onChange={event => setSlug(event.target.value)} />}</Field>
          <button type="button" className="button primary" disabled={publishing} onClick={() => void send("publish")}>{publishing ? "처리 중…" : published ? "고친 내용 발행" : "발행하기"}</button>
          {published && <button type="button" className="button" disabled={publishing} onClick={() => void unpublish()}>비공개로 바꾸기</button>}
        </Popover>
      </div>
    </div>
    {error && <Banner tone="warning">{error} 고친 내용은 이 창에 남아 있습니다. <button type="button" className="text-link" onClick={() => void save()}>다시 저장</button></Banner>}
    <textarea className="post-title-input" aria-label="제목" placeholder="제목" rows={1} maxLength={120} value={title} onChange={event => { const value = event.target.value.replace(/\n/g, ""); setTitle(value); edit({ title: value }); }} onKeyDown={event => { if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); root.current?.querySelector<HTMLElement>(".ProseMirror")?.focus(); } }} />
    <input className="post-tags-input" aria-label="태그" placeholder="태그 (쉼표로 구분)" value={tags} onChange={event => { setTags(event.target.value); edit({ tags: parseTags(event.target.value) }); }} />
    {loadFailed && <Banner tone="warning">편집기를 불러오지 못했습니다. 새로고침해 주세요.</Banner>}
    <div className="post-body-editor prose" ref={root} />
  </div>;
}
