"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronDown, Download, FileArchive, MoreHorizontal, NotebookPen, Pencil, Plus, Trash2 } from "lucide-react";
import type { AcademicCatalog, NavDocument } from "@/types/content";
import { useProgress } from "@/components/lecture/ProgressProvider";
import { useAdmin } from "@/components/admin/AdminContext";
import { useEffect, useState } from "react";
import { forgetNoteDraft, NOTE_TITLE_EVENT, saveNoteTitle } from "@/lib/note-draft";
import { CreateDocumentDialog, type CreateTarget } from "@/components/admin/CreateDocumentDialog";
import { subjectPath } from "@/lib/subjects";
import { isProblemsPath } from "@/lib/access-paths";

type Level = "grade" | "semester" | "subject";

export function Sidebar({ lectures, exams, catalog, onNavigate }: { lectures: NavDocument[]; exams: NavDocument[]; catalog: AcademicCatalog; onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { progress } = useProgress();
  const { isAdmin } = useAdmin();
  // 족보 (/practice) and 문제 (/problems) are both exams; each section lists only its own.
  const problemsMode = isProblemsPath(pathname);
  const practiceMode = problemsMode || pathname.startsWith("/practice");
  const examLabel = problemsMode ? "문제" : "족보";
  const examHome = problemsMode ? "/problems" : "/practice";
  const documents = practiceMode ? exams.filter(exam => isProblemsPath(exam.path) === problemsMode) : lectures;
  const [editedTitles, setEditedTitles] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [createTarget, setCreateTarget] = useState<CreateTarget>();
  useEffect(() => {
    const syncTitle = (event: Event) => {
      const detail = (event as CustomEvent<{ path: string; title: string }>).detail;
      const lecture = documents.find(item => item.path === detail.path);
      if (lecture) setEditedTitles(current => ({ ...current, [detail.path]: detail.title || lecture.title }));
    };
    window.addEventListener(NOTE_TITLE_EVENT, syncTitle);
    return () => window.removeEventListener(NOTE_TITLE_EVENT, syncTitle);
  }, [documents]);
  useEffect(() => {
    const create = () => {
      const current = documents.find(document => document.path === pathname);
      if (!current?.gradeId || !current.semesterId || !current.subjectId) return;
      const subject = catalog.grades.find(grade => grade.id === current.gradeId)?.semesters.find(semester => semester.id === current.semesterId)?.subjects.find(subject => subject.id === current.subjectId);
      if (subject) setCreateTarget({ gradeId: current.gradeId, semesterId: current.semesterId, subjectId: current.subjectId, subjectName: subject.name });
    };
    window.addEventListener("hjs-create-document", create);
    return () => window.removeEventListener("hjs-create-document", create);
  }, [documents, pathname, catalog]);

  const downloadDocument = async (document: NavDocument) => {
    setPending(true);
    try {
      const response = await fetch(`/api/admin/notes/${document.slug.map(encodeURIComponent).join("/")}?kind=${practiceMode ? "practice" : "lectures"}`, { cache: "no-store" });
      const result = await response.json() as { content?: string; error?: string };
      if (!response.ok || typeof result.content !== "string") { window.alert(result.error ?? "문서를 받지 못했습니다."); return; }
      const url = URL.createObjectURL(new Blob([result.content], { type: "text/markdown;charset=utf-8" }));
      const anchor = window.document.createElement("a");
      anchor.href = url; anchor.download = `${document.slug.at(-1)}.md`; anchor.click(); URL.revokeObjectURL(url);
    } catch { window.alert("문서를 받지 못했습니다. 연결을 확인해 주세요."); }
    finally { setPending(false); }
  };

  const catalogAction = async (action: "add" | "rename", level: Level, currentName?: string, ids: { gradeId?: string; semesterId?: string; subjectId?: string } = {}) => {
    const labels = { grade: "학년", semester: "학기", subject: "과목" };
    const name = window.prompt(`${labels[level]} 이름을 입력하세요.`, currentName ?? "");
    if (!name?.trim()) return;
    setPending(true);
    try {
      const response = await fetch("/api/admin/catalog", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, level, name, ...ids }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) { window.alert(result.error ?? "분류를 저장하지 못했습니다."); return; }
      router.refresh();
    } finally { setPending(false); }
  };

  // Opens the template dialog; the new note opens in the editor once it exists.
  const addDocument = (target: CreateTarget) => setCreateTarget(target);
  const openCreated = (path: string) => {
    setCreateTarget(undefined);
    router.refresh(); router.push(`${path}?edit=1`); onNavigate?.();
  };

  const deleteCategory = async (level: Level, label: string, ids: { gradeId?: string; semesterId?: string; subjectId?: string }) => {
    if (!window.confirm(`'${label}' 카테고리를 삭제할까요?\n하위 분류나 노트가 있으면 삭제되지 않습니다.`)) return;
    setPending(true);
    try {
      const response = await fetch("/api/admin/catalog", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete", level, ...ids }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) { window.alert(result.error ?? "카테고리를 삭제하지 못했습니다."); return; }
      router.refresh();
    } finally { setPending(false); }
  };

  const deleteDocument = async (document: NavDocument) => {
    const documentType = practiceMode ? examLabel : "강의 노트";
    if (!window.confirm(`'${editedTitles[document.path] ?? document.title}' ${documentType}를 삭제할까요?\n삭제한 파일은 복구할 수 없습니다.`)) return;
    setPending(true);
    try {
      const response = await fetch(`/api/admin/notes/${document.slug.map(encodeURIComponent).join("/")}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: practiceMode ? "practice" : "lectures" }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) { window.alert(result.error ?? `${documentType}를 삭제하지 못했습니다.`); return; }
      forgetNoteDraft(document.path);
      setEditedTitles(current => {
        const next = { ...current };
        delete next[document.path];
        return next;
      });
      if (pathname === document.path) router.push(practiceMode ? examHome : "/");
      router.refresh();
    } finally { setPending(false); }
  };

  const editButton = (label: string, onClick: () => void) => isAdmin && <button type="button" className="catalog-icon-button" disabled={pending} aria-label={`${label} 이름 수정`} onClick={event => { event.preventDefault(); event.stopPropagation(); onClick(); }}><Pencil size={12} /></button>;
  const addButton = (label: string, onClick: () => void) => isAdmin && <button type="button" className="catalog-icon-button" disabled={pending} aria-label={`${label} 추가`} onClick={event => { event.preventDefault(); event.stopPropagation(); onClick(); }}><Plus size={13} /></button>;
  const deleteButton = (label: string, onClick: () => void) => isAdmin && <button type="button" className="catalog-icon-button catalog-delete-button" disabled={pending} aria-label={`${label} 삭제`} onClick={event => { event.preventDefault(); event.stopPropagation(); onClick(); }}><Trash2 size={12} /></button>;

  // Visitors only see categories that hold something; the admin also sees empty ones so they can fill them.
  const tree = [...catalog.grades].sort((a, b) => a.order - b.order).map(grade => ({
    grade,
    semesters: [...grade.semesters].sort((a, b) => a.order - b.order).map(semester => ({
      semester,
      subjects: [...semester.subjects].sort((a, b) => a.order - b.order).map(subject => ({
        subject,
        path: subjectPath(grade.id, semester.id, subject.id),
        documents: documents.filter(document => document.gradeId === grade.id && document.semesterId === semester.id && document.subjectId === subject.id),
      })).filter(item => isAdmin || item.documents.length > 0),
    })).filter(item => isAdmin || item.subjects.length > 0),
  })).filter(item => isAdmin || item.semesters.length > 0);

  return <nav className="sidebar-content" aria-label="강의 탐색">
    <div className="sidebar-admin-heading"><span className="nav-label">{practiceMode ? `${examLabel} 목록` : "강의 목록"}</span>{addButton("학년", () => catalogAction("add", "grade"))}</div>
    {tree.map(({ grade, semesters }) => <details open className="catalog-grade" key={grade.id}>
      <summary><span>{grade.name}</span><span className="catalog-actions">{editButton(grade.name, () => catalogAction("rename", "grade", grade.name, { gradeId: grade.id }))}{deleteButton(grade.name, () => deleteCategory("grade", grade.name, { gradeId: grade.id }))}{addButton("학기", () => catalogAction("add", "semester", undefined, { gradeId: grade.id }))}<ChevronDown size={14} /></span></summary>
      {semesters.map(({ semester, subjects }) => <details open className="catalog-semester" key={semester.id}>
        <summary><span>{semester.name}</span><span className="catalog-actions">{editButton(semester.name, () => catalogAction("rename", "semester", semester.name, { gradeId: grade.id, semesterId: semester.id }))}{deleteButton(semester.name, () => deleteCategory("semester", semester.name, { gradeId: grade.id, semesterId: semester.id }))}{addButton("과목", () => catalogAction("add", "subject", undefined, { gradeId: grade.id, semesterId: semester.id }))}<ChevronDown size={13} /></span></summary>
        {subjects.map(({ subject, path: subjectHome, documents: subjectDocuments }) => {
          const onSubjectHome = pathname === subjectHome;
          return <details open={onSubjectHome || subjectDocuments.some(document => document.path === pathname)} className="catalog-subject" key={subject.id}><summary>
            {/* The name opens the subject page; the rest of the row folds the list. */}
            <Link prefetch={false} href={practiceMode ? `${subjectHome}#${problemsMode ? "problems" : "practice"}` : subjectHome} onClick={onNavigate} className={`catalog-subject-link${onSubjectHome ? " active" : ""}`} aria-current={onSubjectHome ? "page" : undefined}>{subject.name}</Link>
            <span className="catalog-actions">{editButton(subject.name, () => catalogAction("rename", "subject", subject.name, { gradeId: grade.id, semesterId: semester.id, subjectId: subject.id }))}{deleteButton(subject.name, () => deleteCategory("subject", subject.name, { gradeId: grade.id, semesterId: semester.id, subjectId: subject.id }))}{addButton(practiceMode ? examLabel : "노트", () => addDocument({ gradeId: grade.id, semesterId: semester.id, subjectId: subject.id, subjectName: subject.name }))}<ChevronDown size={12} /></span></summary>
            <div>{subjectDocuments.map(document => <div className="side-document-row" key={document.path}><Link prefetch={false} href={document.path} onClick={onNavigate} className={`side-link ${pathname === document.path ? "active" : ""}`} aria-current={pathname === document.path ? "page" : undefined}><span className="side-order">{String(document.order).padStart(2, "0")}</span><span>{editedTitles[document.path] ?? document.title}</span>{!practiceMode && progress[document.slug.join("/")] && <Check size={14} aria-label="학습 완료" className="trailing" />}</Link>{isAdmin && <details className="note-menu"><summary aria-label={`${editedTitles[document.path] ?? document.title} 메뉴`}><MoreHorizontal size={16} /></summary><div><button type="button" disabled={pending} onClick={() => { const title = window.prompt("노트 이름", editedTitles[document.path] ?? document.title); if (title?.trim()) saveNoteTitle(document.path, title.trim()); }}><Pencil size={14} />이름 바꾸기</button><button type="button" disabled={pending} onClick={() => void downloadDocument(document)}><Download size={14} />MD로 받기</button><button type="button" disabled={pending} className="note-menu-delete" onClick={() => void deleteDocument(document)}><Trash2 size={14} />삭제…</button></div></details>}</div>)}</div>
          </details>;
        })}
      </details>)}
    </details>)}
    <div className="sidebar-section resources"><span className="nav-label">자료</span><Link prefetch={false} href="/practice" onClick={onNavigate} className={`side-link ${pathname.startsWith("/practice") ? "active" : ""}`}><FileArchive size={16} />족보</Link><Link prefetch={false} href="/problems" onClick={onNavigate} className={`side-link ${problemsMode ? "active" : ""}`}><NotebookPen size={16} />문제</Link></div>
    <div className="sidebar-note"><span className="small-logo">HJS STUDY</span><p>학년·학기·과목별로<br />차곡차곡 기록합니다.</p></div>
    {isAdmin && <CreateDocumentDialog kind={practiceMode ? "practice" : "lectures"} problems={problemsMode} target={createTarget} onClose={() => setCreateTarget(undefined)} onCreated={openCreated} />}
  </nav>;
}
