import Link from "next/link";
import { ViewTransition } from "react";
import { LockKeyhole } from "lucide-react";
import type { LectureMeta } from "@/types/content";

export type Exam = LectureMeta & { questionCount?: number };
export const examType = (exam: LectureMeta) => /모의|practice exam/i.test(exam.title) ? "모의고사" : /원문|test.?bank/i.test(exam.title) ? "Test Bank 원문" : /대비|예상|문제은행|퀴즈/.test(exam.title) ? "연습 문제" : /복원|중간|기말|recollection|midterm|final/i.test(exam.title) ? "기출 복원" : "연습 문제";

/** One 족보 or 문제 set. The same transition name on the document header lets the card grow into the page it opens. */
export function ExamCard({ exam }: { exam: Exam }) {
  const facts = [exam.questionCount && `${exam.questionCount}문항`, exam.duration && `${exam.duration}분`].filter(Boolean).join(" · ");
  return <ViewTransition name={`doc:${exam.path}`} share="morph" default="none"><Link prefetch={false} href={exam.path} data-flip={exam.path} data-cursor="비밀번호로 열기" className="lecture-card">
    <div className="card-meta"><span>{String(exam.order).padStart(2, "0")}</span><span>{examType(exam)}</span></div>
    <div className="card-title"><h3>{exam.title}</h3><LockKeyhole aria-label="비밀번호 필요" /></div>
    {exam.description && <p>{exam.description}</p>}
    {facts && <div className="card-facts">{facts}</div>}
  </Link></ViewTransition>;
}
