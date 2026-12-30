import Link from "next/link";
import { ViewTransition } from "react";
import { ChevronRight } from "lucide-react";
import { Footer } from "@/components/layout/Footer";
import type { SubjectSummary } from "@/lib/subjects";
import { ExamCard } from "./ExamCard";
import { LectureCard } from "./LectureCard";
import { SubjectPdfButton } from "./SubjectPdfButton";
import { SubjectProgress } from "./SubjectLectures";
import { isProblemsPath } from "@/lib/access-paths";

export function SubjectPage({ subject }: { subject: SubjectSummary }) {
  const { lectures, exams } = subject;
  return <div className="index-page subject-page">
    <nav className="breadcrumb" aria-label="현재 위치"><Link prefetch={false} href="/lectures">강의 정리</Link><ChevronRight /><span>{subject.gradeName}</span><ChevronRight /><span>{subject.semesterName}</span></nav>
    <ViewTransition name={`subject:${subject.path}`} share="morph" default="none"><header className="subject-hero">
      <div>
        <span className="eyebrow">{subject.gradeName} · {subject.semesterName}</span>
        <h1>{subject.subjectName}</h1>
        <p className="meta">강의 노트 {lectures.length}개 · 족보·문제 {exams.length}개</p>
      </div>
      <SubjectProgress lectures={lectures} />
    </header></ViewTransition>

    {lectures.length > 0 && <section className="subject-block" id="lectures" aria-labelledby="subject-lectures-heading">
      <div className="subject-block-heading"><h2 id="subject-lectures-heading">강의 노트</h2><span className="meta">{lectures.length}개</span><SubjectPdfButton subjectName={subject.subjectName} lectures={lectures} /></div>
      <div className="card-grid">{lectures.map(lecture => <LectureCard key={lecture.path} lecture={lecture} />)}</div>
    </section>}

    {[{ id: "practice", label: "족보", items: exams.filter(exam => !isProblemsPath(exam.path)) }, { id: "problems", label: "문제", items: exams.filter(exam => isProblemsPath(exam.path)) }].map(({ id, label, items }) => items.length > 0 && <section className="subject-block" id={id} key={id} aria-labelledby={`subject-${id}-heading`}>
      <div className="subject-block-heading"><h2 id={`subject-${id}-heading`}>{label}</h2><span className="meta">{items.length}개 · 비밀번호로 열람</span></div>
      <div className="card-grid">{items.map(exam => <ExamCard key={exam.path} exam={exam} />)}</div>
    </section>)}

    {!lectures.length && !exams.length && <div className="empty-state">아직 이 과목에 올린 자료가 없습니다.</div>}
    <Footer />
  </div>;
}
