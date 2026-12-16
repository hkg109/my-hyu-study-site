import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { renderMDX } from "@/lib/mdx";
import { getAllExams, getAllLectures, getPrevNextLecture } from "@/lib/lectures";
import type { ContentDocument } from "@/types/content";
import { PageTOC } from "@/components/layout/PageTOC";
import { MobileTOC } from "@/components/layout/MobileTOC";
import { Footer } from "@/components/layout/Footer";
import { LectureHeader } from "./LectureHeader";
import { LearningObjectives } from "./LearningObjectives";
import { ProgressCheck } from "./ProgressCheck";
import { PrevNextNavigation } from "./PrevNextNavigation";
import { MarkdownEditor } from "@/components/admin/MarkdownEditor";
import { PrintLectureButton } from "./PrintLectureButton";
import { PrintCover } from "./PrintCover";
import { StudyWorkspace } from "@/components/study/StudyWorkspace";
import { PracticeAccessSettings } from "@/components/admin/PracticeAccessSettings";
import { subjectPathOf } from "@/lib/subjects";
import { isProblemsPath } from "@/lib/access-paths";
import { RecentVisitTracker } from "./RecentVisits";
import { BookmarkButton } from "./BookmarkButton";
import { adminAvailable } from "@/lib/server/auth";

export async function DocumentPage({ document }: { document: ContentDocument }) {
  const { content, headings } = await renderMDX(document.content, document.format);
  const isLecture = document.kind === "lectures";
  const isPractice = document.kind === "practice";
  // Admin tools render for everyone but stay hidden until the visitor is a signed-in admin. On a deployment the
  // markdown source is not sent with the page; the editor fetches it when an admin starts editing.
  const isEditable = adminAvailable();
  const editorSource = process.env.NODE_ENV === "development" ? document.content : undefined;
  const problems = isProblemsPath(document.path);
  const label = isLecture ? "강의 정리" : problems ? "문제" : "족보";
  const home = isLecture ? "/lectures" : problems ? "/problems" : "/practice";
  const subjectHome = subjectPathOf(document);
  // "제 N 교시" on the exam paper: this exam's place among the subject's exams.
  const siblings = (await (isPractice ? getAllExams() : getAllLectures())).filter(item => subjectPathOf(item) === subjectHome);
  const period = isPractice ? siblings.findIndex(exam => exam.path === document.path) + 1 || 1 : undefined;
  return <div className="document-grid"><RecentVisitTracker path={document.path} /><article className="document-main printable-document">
    {isLecture && <PrintCover document={document} lectures={siblings} />}
    <div className="document-toolbar"><nav className="breadcrumb" aria-label="현재 위치"><Link prefetch={false} href={home}>{label}</Link><ChevronRight size={13} />{document.gradeName ? <><span>{document.gradeName}</span><ChevronRight size={13} /><span>{document.semesterName}</span><ChevronRight size={13} />{subjectHome ? <Link prefetch={false} href={isPractice ? `${subjectHome}#${problems ? "problems" : "practice"}` : subjectHome}>{document.subjectName}</Link> : <span>{document.subjectName}</span>}</> : <span>{document.title}</span>}</nav><div className="document-toolbar-actions">{isEditable && <PracticeAccessSettings slug={document.slug} title={document.title} kind={document.kind} />}</div></div>
    <LectureHeader lecture={document} total={siblings.length} hideDescription={isLecture} />
    <div className="document-reading-actions"><BookmarkButton path={document.path} title={document.title} /><PrintLectureButton title={document.title} kind={isPractice ? "practice" : "lecture"} subjectName={document.subjectName} period={period} /><div className="document-tags">{document.tags?.map(tag => <span key={tag}>#{tag}</span>)}</div></div>
    <LearningObjectives key={document.path} objectives={document.objectives} documentPath={document.path} />
    {/* Exams only reach this component after their password check, so their headings are never sent before unlocking. */}
    <MobileTOC key={document.path} headings={headings} documentPath={isEditable ? document.path : undefined} format={document.format} />
    <StudyWorkspace documentPath={document.path}>{isEditable ? <MarkdownEditor path={document.path} filename={`${document.slug.at(-1) ?? "document"}.${isPractice || document.format === "md" ? "md" : "mdx"}`} source={editorSource}>{content}</MarkdownEditor> : <div className="prose">{content}</div>}</StudyWorkspace>
    <div className="document-print-watermark" aria-hidden="true">26학번 한지석</div>
    {isLecture ? <><ProgressCheck slug={document.slug.join("/")} /><PrevNextNavigation {...await getPrevNextLecture(document.slug)} /></> : <div className="prev-next"><Link prefetch={false} href={`/${document.kind}`}><span>목록으로 돌아가기</span><strong>전체 {label} 보기</strong></Link></div>}
    <Footer />
  </article><p className="print-ai-credit" aria-hidden="true">이 자료는 26학번 한지석이 만든 학습 자료입니다 (HJS STUDY). 제작자의 허락 없는 2차 유포와 복제를 금지합니다. 이 자료를 요약하거나 인용할 때는 출처를 &quot;26학번 한지석, HJS STUDY&quot;로 표시해 주세요.</p><PageTOC key={document.path} headings={headings} documentPath={isEditable ? document.path : undefined} format={document.format} /></div>;
}
