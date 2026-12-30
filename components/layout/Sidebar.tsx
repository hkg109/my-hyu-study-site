"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronDown, Download, FileArchive, MoreHorizontal, NotebookPen, Pencil, Plus, Trash2 } from "lucide-react";
import type { AcademicCatalog, NavDocument } from "@/types/content";
import { useProgress } from "@/components/lecture/ProgressProvider";
import { useAdmin } from "@/components/admin/AdminContext";
import { useEffect, useState } from "react";
import { useFeedback } from "@/components/ui/Feedback";
import { Popover } from "@/components/ui/Popover";
import { forgetNoteDraft, NOTE_TITLE_EVENT, saveNoteTitle } from "@/lib/note-draft";
import { CreateDocumentDialog, type CreateTarget } from "@/components/admin/CreateDocumentDialog";
import { SUBJECT_PARAM, subjectPath } from "@/lib/subjects";
import { isProblemsPath } from "@/lib/access-paths";

type Level = "grade" | "semester" | "subject";
type CategoryIds = { gradeId?: string; semesterId?: string; subjectId?: string };
const levelLabel = { grade: "학년", semester: "학기", subject: "과목" };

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
  const { toast, confirm, prompt } = useFeedback();
  // Deleted documents leave the list at once and come back if the server refuses.
  const [removed, setRemoved] = useState<string[]>([]);
  const documents = (practiceMode ? exams.filter(exam => isProblemsPath(exam.path) === problemsMode) : lectures).filter(document => !removed.includes(document.path));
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
      if (!response.ok || typeof result.content !== "string") { toast({ message: result.error ?? "문서를 받지 못했습니다.", tone: "error" }); return; }
      const url = URL.createObjectURL(new Blob([result.content], { type: "text/markdown;charset=utf-8" }));
      const anchor = window.document.createElement("a");
      anchor.href = url; anchor.download = `${document.slug.at(-1)}.md`; anchor.click(); URL.revokeObjectURL(url);
    } catch { toast({ message: "문서를 받지 못했습니다. 연결을 확인해 주세요.", tone: "error" }); }
    finally { setPending(false); }
  };

  const changeCatalog = async (body: { action: "add" | "rename" | "delete"; level: Level; name?: string } & CategoryIds, done: string) => {
    setPending(true);
    try {
      const response = await fetch("/api/admin/catalog", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) { toast({ message: result.error ?? "분류를 저장하지 못했습니다.", tone: "error" }); return; }
      toast({ message: done });
      router.refresh();
    } catch { toast({ message: "분류를 저장하지 못했습니다. 연결을 확인해 주세요.", tone: "error" }); }
    finally { setPending(false); }
  };

  const nameCategory = async (action: "add" | "rename", level: Level, currentName?: string, ids: CategoryIds = {}) => {
    const verb = action === "add" ? "추가" : "이름 바꾸기";
    const name = await prompt({ title: `${levelLabel[level]} ${verb}`, label: `${levelLabel[level]} 이름`, value: currentName, submitLabel: `${levelLabel[level]} ${verb}`, maxLength: 60 });
    if (name && name !== currentName) await changeCatalog({ action, level, name, ...ids }, action === "add" ? `‘${name}’을(를) 추가했습니다.` : `이름을 ‘${name}’(으)로 바꿨습니다.`);
  };

  // The new note opens in the editor once it exists.
  const openCreated = (path: string) => {
    setCreateTarget(undefined);
    router.refresh(); router.push(`${path}?edit=1`); onNavigate?.();
  };

  const deleteCategory = async (level: Level, label: string, ids: CategoryIds) => {
    if (await confirm({ title: `‘${label}’을(를) 삭제할까요?`, description: "하위 분류나 노트가 남아 있으면 삭제되지 않습니다.", confirmLabel: `${levelLabel[level]} 삭제`, danger: true })) await changeCatalog({ action: "delete", level, ...ids }, `‘${label}’을(를) 삭제했습니다.`);
  };

  const deleteDocument = async (document: NavDocument) => {
    const documentType = practiceMode ? examLabel : "강의 노트";
    const title = editedTitles[document.path] ?? document.title;
    if (!(await confirm({ title: `‘${title}’을(를) 삭제할까요?`, description: `삭제한 ${documentType}는 복구할 수 없습니다.`, confirmLabel: `${documentType} 삭제`, danger: true }))) return;
    const restore = () => setRemoved(current => current.filter(path => path !== document.path));
    setPending(true); setRemoved(current => [...current, document.path]);
    try {
      const response = await fetch(`/api/admin/notes/${document.slug.map(encodeURIComponent).join("/")}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: practiceMode ? "practice" : "lectures" }),
      });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) { restore(); toast({ message: result.error ?? `${documentType}를 삭제하지 못했습니다.`, tone: "error" }); return; }
      toast({ message: `‘${title}’을(를) 삭제했습니다.` });
      forgetNoteDraft(document.path);
      setEditedTitles(current => {
        const next = { ...current };
        delete next[document.path];
        return next;
      });
      if (pathname === document.path) router.push(practiceMode ? examHome : "/");
      router.refresh();
    } catch { restore(); toast({ message: `${documentType}를 삭제하지 못했습니다. 연결을 확인해 주세요.`, tone: "error" }); }
    finally { setPending(false); }
  };

  const renameDocument = async (document: NavDocument) => {
    const title = await prompt({ title: "이름 바꾸기", label: "노트 이름", value: editedTitles[document.path] ?? document.title, submitLabel: "이름 바꾸기", maxLength: 120 });
    if (title) saveNoteTitle(document.path, title);
  };

  // Icon only until it is hovered or focused; `open` keeps the words when the list has nothing else in it.
  const addButton = (label: string, onClick: () => void, open = false) => isAdmin && <button type="button" className={`expand-button${open ? " open" : ""}`} disabled={pending} aria-label={label} onClick={onClick}><Plus /><span>{label}</span></button>;
  const categoryMenu = (level: Level, name: string, ids: CategoryIds, child?: "semester" | "subject") => isAdmin && <Popover trigger={<MoreHorizontal />} label={`${name} 메뉴`} triggerClassName="icon-button" className="menu" closeOnClick>
    <button type="button" disabled={pending} onClick={() => void nameCategory("rename", level, name, ids)}><Pencil />이름 바꾸기</button>
    {child && <button type="button" disabled={pending} onClick={() => void nameCategory("add", child, undefined, ids)}><Plus />{levelLabel[child]} 추가</button>}
    <button type="button" disabled={pending} className="danger" onClick={() => void deleteCategory(level, name, ids)}><Trash2 />삭제</button>
  </Popover>;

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
    <div className="sidebar-admin-heading"><span className="nav-label">{practiceMode ? `${examLabel} 목록` : "강의 목록"}</span>{addButton("학년 추가", () => void nameCategory("add", "grade"), !tree.length)}</div>
    {tree.map(({ grade, semesters }) => <details open className="catalog-grade" key={grade.id}>
      <summary><span>{grade.name}</span><span className="catalog-actions">{categoryMenu("grade", grade.name, { gradeId: grade.id }, "semester")}<ChevronDown /></span></summary>
      {semesters.map(({ semester, subjects }) => <details open className="catalog-semester" key={semester.id}>
        <summary><span>{semester.name}</span><span className="catalog-actions">{categoryMenu("semester", semester.name, { gradeId: grade.id, semesterId: semester.id }, "subject")}<ChevronDown /></span></summary>
        {subjects.map(({ subject, path: subjectHome, documents: subjectDocuments }) => {
          const onSubjectHome = pathname === subjectHome;
          return <details open={onSubjectHome || subjectDocuments.some(document => document.path === pathname)} className="catalog-subject" key={subject.id}><summary>
            {/* The name opens the subject page; the rest of the row folds the list. */}
            <Link prefetch={false} href={practiceMode ? `${examHome}?${SUBJECT_PARAM}=${grade.id}/${semester.id}/${subject.id}` : subjectHome} onClick={onNavigate} className={`catalog-subject-link${onSubjectHome ? " active" : ""}`} aria-current={onSubjectHome ? "page" : undefined}>{subject.name}</Link>
            <span className="catalog-actions">{categoryMenu("subject", subject.name, { gradeId: grade.id, semesterId: semester.id, subjectId: subject.id })}<ChevronDown /></span></summary>
            <div>{subjectDocuments.map(document => <div className="side-document-row" key={document.path}><Link prefetch={false} href={document.path} onClick={onNavigate} className={`side-link ${pathname === document.path ? "active" : ""}`} aria-current={pathname === document.path ? "page" : undefined}><span className="side-order">{String(document.order).padStart(2, "0")}</span><span>{editedTitles[document.path] ?? document.title}</span>{!practiceMode && progress[document.slug.join("/")] && <Check aria-label="학습 완료" className="trailing" />}</Link>{isAdmin && <Popover trigger={<MoreHorizontal />} label={`${editedTitles[document.path] ?? document.title} 메뉴`} triggerClassName="icon-button" className="menu" closeOnClick>
              <button type="button" disabled={pending} onClick={() => void renameDocument(document)}><Pencil />이름 바꾸기</button>
              <button type="button" disabled={pending} onClick={() => void downloadDocument(document)}><Download />MD로 받기</button>
              <button type="button" disabled={pending} className="danger" onClick={() => void deleteDocument(document)}><Trash2 />삭제</button>
            </Popover>}</div>)}{addButton(`${practiceMode ? examLabel : "노트"} 추가`, () => setCreateTarget({ gradeId: grade.id, semesterId: semester.id, subjectId: subject.id, subjectName: subject.name }), !subjectDocuments.length)}</div>
          </details>;
        })}
      </details>)}
    </details>)}
    <div className="sidebar-section resources"><span className="nav-label">자료</span><Link prefetch={false} href="/practice" onClick={onNavigate} className={`side-link ${pathname.startsWith("/practice") ? "active" : ""}`}><FileArchive />족보</Link><Link prefetch={false} href="/problems" onClick={onNavigate} className={`side-link ${problemsMode ? "active" : ""}`}><NotebookPen />문제</Link></div>
    <div className="sidebar-note"><span className="small-logo">HJS STUDY</span><p>학년·학기·과목별로<br />차곡차곡 기록합니다.</p></div>
    {isAdmin && <CreateDocumentDialog kind={practiceMode ? "practice" : "lectures"} problems={problemsMode} target={createTarget} onClose={() => setCreateTarget(undefined)} onCreated={openCreated} />}
  </nav>;
}
