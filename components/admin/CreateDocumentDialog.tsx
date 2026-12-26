"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useId, useState } from "react";
import { defaultTemplateId, findTemplate, templatesFor, type TemplateKind } from "@/lib/note-templates";
import { documentOrderError, DocumentOrderField } from "./DocumentOrderField";
import { examPasswordError, ExamPasswordField } from "./ExamPasswordField";
import { UploadDocumentForm } from "./UploadDocumentForm";
import { Banner } from "@/components/ui/Banner";
import { Field } from "@/components/ui/Field";
import { TabUnderline } from "@/components/ui/TabUnderline";
import { placeServerError, type DocumentFormErrors } from "./document-form";

export interface CreateTarget { gradeId: string; semesterId: string; subjectId: string; subjectName: string }

const kindLabel = (kind: TemplateKind, problems = false) => kind === "practice" ? (problems ? "문제" : "족보") : "강의 노트";

// Creates a new note from one of lib/note-templates.ts. On failure the title and choices stay as typed.
export function CreateDocumentDialog({ kind, problems = false, target, onClose, onCreated }: { kind: TemplateKind; problems?: boolean; target?: CreateTarget; onClose: () => void; onCreated: (path: string) => void }) {
  const [mode, setMode] = useState<"template" | "upload">("template");
  const [step, setStep] = useState("");
  const choose = (next: "template" | "upload") => { if (next !== mode) setStep(next === "upload" ? "next" : "previous"); setMode(next); };
  return <Dialog.Root open={Boolean(target)} onOpenChange={open => { if (!open) { onClose(); setMode("template"); setStep(""); } }}>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay admin-dialog-overlay" />
      <Dialog.Content className="admin-dialog admin-wide-dialog create-document-dialog" aria-describedby="create-document-description">
        <div className="create-mode-tabs" role="tablist" aria-label="만드는 방법">
          <button type="button" role="tab" aria-selected={mode === "template"} className={mode === "template" ? "active" : undefined} onClick={() => choose("template")}>템플릿으로 만들기</button>
          <button type="button" role="tab" aria-selected={mode === "upload"} className={mode === "upload" ? "active" : undefined} onClick={() => choose("upload")}>MD 파일 올리기</button>
          <TabUnderline active={mode} />
        </div>
        {target && <div className={`step-panel ${step}`} key={mode}>{mode === "template"
          ? <CreateDocumentForm key={`${kind}:${target.subjectId}`} kind={kind} problems={problems} target={target} onCreated={onCreated} />
          : <UploadDocumentForm key={`upload:${kind}:${target.subjectId}`} kind={kind} problems={problems} target={target} onCreated={onCreated} />}</div>}
        <Dialog.Close asChild><button className="icon-button admin-dialog-close" aria-label="새 문서 창 닫기" data-tooltip="닫기"><X /></button></Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

function CreateDocumentForm({ kind, problems, target, onCreated }: { kind: TemplateKind; problems: boolean; target: CreateTarget; onCreated: (path: string) => void }) {
  const id = useId();
  const templates = templatesFor(kind);
  const [title, setTitle] = useState("");
  const [templateId, setTemplateId] = useState(defaultTemplateId(kind));
  const [password, setPassword] = useState("");
  const [order, setOrder] = useState("");
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<DocumentFormErrors>({});
  const template = findTemplate(kind, templateId) ?? templates[0];

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const found = { title: title.trim() ? undefined : "제목을 입력해 주세요.", order: documentOrderError(order), password: kind === "practice" ? examPasswordError(password) : undefined };
    setErrors(found);
    if (found.title || found.order || found.password) return;
    setPending(true);
    try {
      const response = await fetch(kind === "practice" ? "/api/admin/practice" : "/api/admin/lectures", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gradeId: target.gradeId, semesterId: target.semesterId, subjectId: target.subjectId, title: title.trim(), templateId: template.id, ...(order && { order: Number(order) }), ...(kind === "practice" && { access: { mode: "default", ...(password && { password }) } }), ...(problems && { section: "problems" }) }),
      });
      const result = await response.json().catch(() => ({})) as { error?: string; path?: string };
      if (!response.ok || !result.path) { setErrors(placeServerError(result.error ?? `${kindLabel(kind, problems)}를 만들지 못했습니다.`)); return; }
      onCreated(result.path);
    } catch { setErrors({ form: `${kindLabel(kind, problems)}를 만들지 못했습니다. 연결을 확인해 주세요.` }); }
    finally { setPending(false); }
  };

  const frontmatter = ["---", `title: ${JSON.stringify(title.trim() || `새 ${kindLabel(kind, problems)}`)}`, 'description: ""', `order: ${order || "(과목의 다음 번호)"}`, "published: true", "---"].join("\n");

  return <form onSubmit={submit} className="form" noValidate>
    <div>
    <Dialog.Title>새 {kindLabel(kind, problems)}</Dialog.Title>
    <Dialog.Description id="create-document-description"><strong>{target.subjectName}</strong>에 새 {kindLabel(kind, problems)}를 만듭니다. 파일 이름은 자동으로 정해지고, 순서는 비워 두면 맨 뒤가 됩니다.</Dialog.Description></div>

    <Field label="제목" error={errors.title}>{control => <input {...control} value={title} onChange={event => { setTitle(event.target.value); setErrors({ ...errors, title: undefined }); }} maxLength={120} placeholder={kind === "practice" ? (problems ? "예: 자료구조 기말 예상문제 1세트" : "예: 자료구조 중간고사 족보") : "예: 3주차 반복문"} autoFocus />}</Field>

    <DocumentOrderField value={order} onChange={next => { setOrder(next); setErrors({ ...errors, order: undefined }); }} disabled={pending} error={errors.order} />

    <fieldset className="template-picker" disabled={pending}>
      <legend>템플릿</legend>
      {templates.map(item => <label key={item.id} className={`template-option${item.id === template.id ? " selected" : ""}`}>
        <input type="radio" name={`${id}-template`} value={item.id} checked={item.id === template.id} onChange={() => setTemplateId(item.id)} />
        <span><strong>{item.label}</strong><small>{item.description}</small></span>
      </label>)}
    </fieldset>

    <section className="template-preview" aria-labelledby={`${id}-preview`}>
      <h3 id={`${id}-preview`}>생성될 구조</h3>
      <ol>{template.outline.map(section => <li key={section}>{section}</li>)}</ol>
      <details><summary>Markdown 미리보기</summary><pre>{`${frontmatter}\n\n${template.body(kind)}`}</pre></details>
    </section>

    {kind === "practice" && <ExamPasswordField label={kindLabel(kind, problems)} value={password} onChange={next => { setPassword(next); setErrors({ ...errors, password: undefined }); }} disabled={pending} error={errors.password} />}

    {errors.form && <Banner tone="warning">{errors.form}</Banner>}
    <button type="submit" className="button primary" disabled={pending}>{pending ? "만드는 중…" : `${kindLabel(kind, problems)} 만들기`}</button>
  </form>;
}
