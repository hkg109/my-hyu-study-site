import { ArrowLeft, ChevronRight, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { ViewTransition } from "react";
import { Field } from "@/components/ui/Field";
import { redirect } from "next/navigation";
import { getDocument } from "@/lib/content";
import { isProblemsPath, lockedViewPath, safePracticePath } from "@/lib/access";
import { documentLockFor, isAdminViewer } from "@/lib/server/auth";
import { questionCount } from "@/lib/document-stats";

export const metadata = { title: "잠긴 문서", description: "비밀번호를 입력해야 볼 수 있는 족보나 강의입니다.", robots: { index: false } };

export default async function UnlockPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  // Every exam and locked lecture has its own password, so the form always unlocks one specific document.
  const [, section, ...slug] = safePracticePath(next).split("/");
  const kind = section === "lectures" ? "lectures" : "practice";
  const doc = await getDocument(kind, slug);
  if (!doc) redirect(section === "problems" ? "/problems" : "/practice");
  const isLecture = kind === "lectures";
  if (isLecture && !doc.locked) redirect(doc.path);
  const viewPath = isLecture ? lockedViewPath(doc.path) : doc.path;
  // A signed-in admin goes straight to the document.
  if (await isAdminViewer()) redirect(viewPath);
  // Visitors only learn that the document can't be opened right now, never which setting is missing.
  const available = (await documentLockFor(kind, slug, viewPath)).ok;
  const problems = isProblemsPath(doc.path);
  const label = isLecture ? "강의" : problems ? "문제" : "족보";
  const home = isLecture ? "/lectures" : problems ? "/problems" : "/practice";
  return <div className="index-page unlock-page">
    <nav className="breadcrumb" aria-label="현재 위치"><Link href={home}>{isLecture ? "강의 정리" : label}</Link><ChevronRight /><span>{doc.subjectName}</span></nav>
    <ViewTransition name={`doc:${doc.path}`} share="morph" default="none"><section className="unlock-card" aria-labelledby="unlock-title">
      <div className="unlock-preview"><span className="eyebrow">{label} {String(doc.order).padStart(2, "0")} · {doc.subjectName}</span><h2>{doc.title}</h2><p>{doc.description}</p>{!isLecture && <><div className="unlock-stats"><span><strong>{questionCount(doc.content, doc.format)}</strong>문항</span><span><strong>{doc.duration ? `${doc.duration}분` : "자율"}</strong>권장 시간</span></div><div className="unlock-includes"><span>정답·해설</span><span>포함</span></div><div className="unlock-includes"><span>시험지 양식 PDF</span><span>저장 가능</span></div></>}</div>
      <div className="unlock-form-pane">
      <div className="admin-dialog-icon"><LockKeyhole /></div>
      <h1 id="unlock-title">{available ? "비밀번호가 필요해요" : `지금은 열 수 없는 ${label}입니다`}</h1>
      {available ? <>
        <p>스터디에서 받은 이 {label}의 비밀번호를 입력하세요.</p>
        <form method="post" action="/api/practice-access" className="form">
          <input type="hidden" name="next" value={doc.path} />
          <Field label="비밀번호" error={error ? "비밀번호가 맞지 않습니다. 다시 입력해 주세요." : undefined}>{control => <input {...control} name="password" type="password" autoComplete="current-password" autoFocus required />}</Field>
          <button className="button primary" type="submit">{label} 열기</button>
        </form>
      </> : <p><strong>{doc.title}</strong>의 잠금 설정이 아직 준비되지 않았습니다. 잠시 후 다시 시도하거나 사이트 운영자에게 알려 주세요.</p>}
      <Link className="unlock-back" href={home}><ArrowLeft />{label} 목록으로</Link>
      </div>
    </section></ViewTransition>
  </div>;
}
