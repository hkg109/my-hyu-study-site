"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useMemo, useState } from "react";
import { guessTitle, IMAGE_TYPES, localImageReferences, safeFileName } from "@/lib/upload-markdown";
import type { TemplateKind } from "@/lib/note-templates";
import { documentOrderError, DocumentOrderField } from "./DocumentOrderField";
import { examPasswordError, ExamPasswordField } from "./ExamPasswordField";
import type { CreateTarget } from "./CreateDocumentDialog";
import { Banner } from "@/components/ui/Banner";
import { Field } from "@/components/ui/Field";
import { placeServerError, type DocumentFormErrors } from "./document-form";

const kindLabel = (kind: TemplateKind, problems = false) => kind === "practice" ? (problems ? "문제" : "족보") : "강의 노트";
const frontmatterTitle = (text: string) => /^---\n[\s\S]*?^title:\s*["']?(.+?)["']?\s*$[\s\S]*?^---/m.exec(text)?.[1];
const withoutFrontmatter = (text: string) => text.replace(/^---\n[\s\S]*?\n---\n?/, "");

// Creates a document from an .md file and the pictures it uses. The server stores the pictures,
// rewrites the markdown's image paths to them, and gives the document the subject's next number.
export function UploadDocumentForm({ kind, problems = false, target, onCreated }: { kind: TemplateKind; problems?: boolean; target: CreateTarget; onCreated: (path: string) => void }) {
  const [markdown, setMarkdown] = useState<File>();
  const [text, setText] = useState("");
  const [images, setImages] = useState<File[]>([]);
  const [title, setTitle] = useState("");
  const [password, setPassword] = useState("");
  const [order, setOrder] = useState("");
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<DocumentFormErrors>({});

  const chooseMarkdown = async (file?: File) => {
    setErrors({}); setMarkdown(file); setText("");
    if (!file) return;
    const content = (await file.text()).replace(/\r\n/g, "\n");
    setText(content);
    setTitle(guessTitle(frontmatterTitle(content), withoutFrontmatter(content), file.name));
  };

  // Which pictures the markdown points at, and which of them haven't been attached yet
  const references = useMemo(() => localImageReferences(withoutFrontmatter(text)), [text]);
  const attached = new Set(images.map(image => safeFileName(image.name)));
  const missing = references.filter(reference => !attached.has(safeFileName(decodeURIComponent(reference))));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const found = { markdown: markdown ? undefined : "MD 파일을 골라 주세요.", title: markdown && !title.trim() ? "제목을 입력해 주세요." : undefined, order: documentOrderError(order), password: kind === "practice" ? examPasswordError(password) : undefined };
    setErrors(found);
    if (!markdown || found.title || found.order || found.password) return;
    const form = new FormData();
    if (order) form.set("order", order);
    form.set("kind", kind);
    if (problems) form.set("section", "problems");
    form.set("gradeId", target.gradeId); form.set("semesterId", target.semesterId); form.set("subjectId", target.subjectId);
    form.set("title", title.trim());
    form.set("markdown", markdown);
    for (const image of images) form.append("images", image);
    if (kind === "practice" && password) form.set("password", password);
    setPending(true);
    try {
      const response = await fetch("/api/admin/upload", { method: "POST", body: form });
      const result = await response.json().catch(() => ({})) as { error?: string; path?: string };
      if (!response.ok || !result.path) { setErrors(placeServerError(result.error ?? `${kindLabel(kind, problems)}를 만들지 못했습니다.`)); return; }
      onCreated(result.path);
    } catch { setErrors({ form: `${kindLabel(kind, problems)}를 만들지 못했습니다. 네트워크 연결을 확인해 주세요.` }); }
    finally { setPending(false); }
  };

  return <form onSubmit={submit} className="form" noValidate>
    <div>
    <Dialog.Title>MD 파일로 새 {kindLabel(kind, problems)}</Dialog.Title>
    <Dialog.Description id="create-document-description"><strong>{target.subjectName}</strong>에 MD 파일과 그림으로 새 {kindLabel(kind, problems)}를 만듭니다. 순서는 비워 두면 맨 뒤가 되고, 본문의 그림 경로는 올린 그림 주소로 바뀝니다.</Dialog.Description></div>

    <Field label="MD 파일" error={errors.markdown}>{control => <input {...control} type="file" accept=".md,.mdx,.markdown,text/markdown" onChange={event => void chooseMarkdown(event.target.files?.[0])} disabled={pending} />}</Field>
    <Field label="그림" help={images.length ? `그림 ${images.length}개: ${images.map(image => image.name).join(", ")}` : "svg, png, jpg, webp, gif 파일을 여러 개 고를 수 있습니다."}>{control => <input {...control} type="file" multiple accept={Object.keys(IMAGE_TYPES).map(ext => `.${ext}`).join(",")} onChange={event => setImages([...(event.target.files ?? [])])} disabled={pending} />}</Field>

    {markdown && <>
      <Field label="제목" error={errors.title}>{control => <input {...control} value={title} onChange={event => { setTitle(event.target.value); setErrors({ ...errors, title: undefined }); }} maxLength={120} />}</Field>
      {references.length > 0 && <section className="template-preview" aria-label="본문의 그림">
        <h3>본문이 쓰는 그림 {references.length}개</h3>
        {missing.length ? <p className="field-error" role="status">아직 고르지 않은 그림: {missing.join(", ")} — 같은 이름의 파일을 그림 칸에 추가해 주세요. 그대로 만들면 이 그림들은 깨져 보입니다.</p>
          : <p className="field-help">모든 그림이 준비됐습니다.</p>}
      </section>}
    </>}

    <DocumentOrderField value={order} onChange={next => { setOrder(next); setErrors({ ...errors, order: undefined }); }} disabled={pending} error={errors.order} />

    {kind === "practice" && <ExamPasswordField label={kindLabel(kind, problems)} value={password} onChange={next => { setPassword(next); setErrors({ ...errors, password: undefined }); }} disabled={pending} error={errors.password} />}

    {errors.form && <Banner tone="warning">{errors.form}</Banner>}
    <button type="submit" className="button primary" disabled={pending}>{pending ? "올리는 중…" : `${kindLabel(kind, problems)} 만들기`}</button>
  </form>;
}
