"use client";

import Link from "next/link";
import { ArrowRight, LockKeyhole, Search } from "lucide-react";
import { useRef, useState, ViewTransition } from "react";
import { Field } from "@/components/ui/Field";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { TabUnderline } from "@/components/ui/TabUnderline";
import { useFlip } from "@/components/ui/useFlip";
import type { LectureMeta } from "@/types/content";
import { subjectPathOf } from "@/lib/subjects";

type Exam = LectureMeta & { questionCount: number };
const examType = (exam: LectureMeta) => /모의|practice exam/i.test(exam.title) ? "모의고사" : /원문|test.?bank/i.test(exam.title) ? "Test Bank 원문" : /대비|예상|문제은행|퀴즈/.test(exam.title) ? "연습 문제" : /복원|중간|기말|recollection|midterm|final/i.test(exam.title) ? "기출 복원" : "연습 문제";

const sorts = {
  order: { label: "번호 순", compare: (a: Exam, b: Exam) => a.order - b.order },
  title: { label: "이름 순", compare: (a: Exam, b: Exam) => a.title.localeCompare(b.title, "ko", { numeric: true }) },
  questions: { label: "문항 많은 순", compare: (a: Exam, b: Exam) => b.questionCount - a.questionCount },
};

export function PracticeList({ exams, label = "족보", intro = "시험지 형식의 연습 문제와 해설. 비밀번호로 열고 이 기기에서 이어서 학습하세요." }: { exams: Exam[]; label?: string; intro?: string }) {
  const [type, setType] = useState("전체");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<keyof typeof sorts>("order");
  const list = useRef<HTMLDivElement>(null);
  useFlip(list);
  const types = ["전체", ...new Set(exams.map(examType))];
  const visible = exams.filter(exam => (type === "전체" || examType(exam) === type) && `${exam.title} ${exam.description} ${exam.subjectName} ${exam.gradeName} ${exam.semesterName}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const groups = new Map<string, Exam[]>();
  for (const exam of visible) {
    const key = subjectPathOf(exam) ?? exam.path;
    const group = groups.get(key) ?? [];
    group.push(exam); groups.set(key, group);
  }
  return <div className="practice-library" ref={list}>
    <header className="practice-library-header"><div><h1>{label}</h1><p>{intro}</p></div><div className="practice-library-stats"><span><strong><RollingNumber value={visible.length} /></strong>{label}</span><span><strong><RollingNumber value={groups.size} /></strong>과목</span></div></header>
    <div className="practice-library-tools"><div className="practice-filter-tabs" aria-label={`${label} 유형`}>{types.map(item => <button key={item} type="button" aria-pressed={type === item} onClick={() => setType(item)}>{item} <span>{item === "전체" ? exams.length : exams.filter(exam => examType(exam) === item).length}</span></button>)}<TabUnderline active={type} /></div><div className="practice-library-fields">
      <Field label={`${label} 검색`}>{control => <div className="practice-search"><Search /><input {...control} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="이름이나 연도" /></div>}</Field>
      <Field label="정렬">{control => <select {...control} value={sort} onChange={event => setSort(event.target.value as keyof typeof sorts)}>{Object.entries(sorts).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}</select>}</Field>
    </div></div>
    <div aria-live="polite" className="sr-only">검색 결과 {visible.length}개</div>
    {[...groups.entries()].map(([path, items]) => <section className="practice-subject" key={path}>
      <header><div><span>{items[0].gradeName} {items[0].semesterName}</span><h2>{items[0].subjectName}</h2><small>{items.length}개</small></div><Link href={path}>강의 노트로<ArrowRight /></Link></header>
      <div className="practice-table-head" aria-hidden="true"><span>번호</span><span>{label}</span><span>유형</span><span>문항</span><span>시간</span><span /></div>
      {items.toSorted(sorts[sort].compare).map(exam => <ViewTransition name={`doc:${exam.path}`} share="morph" default="none" key={exam.path}><Link prefetch={false} href={exam.path} data-flip={exam.path} data-cursor="비밀번호로 열기" className="practice-row"><span className="practice-number">{String(exam.order).padStart(2, "0")}</span><div className="practice-row-title"><strong>{exam.title}</strong><p>{exam.description}</p></div><span className="practice-type">{examType(exam)}</span><span className="practice-row-count">{exam.questionCount || "—"}</span><span className="practice-row-time">{exam.duration ? `${exam.duration}분` : "—"}</span><LockKeyhole className="practice-row-lock" aria-label="비밀번호로 열기" /></Link></ViewTransition>)}
    </section>)}
    {visible.length === 0 && <div className="empty-state">조건에 맞는 {label}가 없습니다. 검색어나 유형을 바꿔 보세요.</div>}
  </div>;
}
