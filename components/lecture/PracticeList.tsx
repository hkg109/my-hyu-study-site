"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight, Search } from "lucide-react";
import { Suspense, useRef, useState } from "react";
import { Field } from "@/components/ui/Field";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { TabUnderline } from "@/components/ui/TabUnderline";
import { useFlip } from "@/components/ui/useFlip";
import { SUBJECT_PARAM, subjectPathOf } from "@/lib/subjects";
import { ExamCard, examType, type Exam as ExamData } from "./ExamCard";

type Exam = ExamData & { questionCount: number };
type Props = { exams: Exam[]; label?: string; intro?: string };

const total = (items: Exam[]) => items.reduce((sum, exam) => sum + exam.questionCount, 0);
const byName = (a = "", b = "") => a.localeCompare(b, "ko", { numeric: true });
const sorts = {
  order: { label: "번호 순", exam: (a: Exam, b: Exam) => a.order - b.order, subject: () => 0 },
  title: { label: "이름 순", exam: (a: Exam, b: Exam) => byName(a.title, b.title), subject: (a: Exam[], b: Exam[]) => byName(a[0].subjectName, b[0].subjectName) },
  questions: { label: "문항 많은 순", exam: (a: Exam, b: Exam) => b.questionCount - a.questionCount, subject: (a: Exam[], b: Exam[]) => total(b) - total(a) },
};
const subjectOf = (exam: Exam) => (subjectPathOf(exam) ?? exam.path).replace(/^\/lectures\//, "");

/** Subject cards first; ?subject= opens one subject's cards on the same page. The page is prerendered, so its HTML holds the subject cards. */
export function PracticeList(props: Props) {
  return <Suspense fallback={<Library {...props} />}><SubjectFromUrl {...props} /></Suspense>;
}

function SubjectFromUrl(props: Props) {
  return <Library {...props} subject={useSearchParams().get(SUBJECT_PARAM) ?? undefined} />;
}

function Library({ exams, subject, label = "족보", intro = "시험지 형식의 연습 문제와 해설. 비밀번호로 열고 이 기기에서 이어서 학습하세요." }: Props & { subject?: string }) {
  const [chosenType, setType] = useState("전체");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<keyof typeof sorts>("order");
  // A search ends when another subject opens, whether from a card, the sidebar or the back button.
  const [searchedSubject, setSearchedSubject] = useState(subject);
  if (searchedSubject !== subject) { setSearchedSubject(subject); setQuery(""); }
  const list = useRef<HTMLDivElement>(null);
  useFlip(list);

  const inSubject = exams.filter(exam => subjectOf(exam) === subject);
  const opened = inSubject[0];
  const scope = opened ? inSubject : exams;
  const types = ["전체", ...new Set(scope.map(examType))];
  // A type picked for all subjects may not exist in the one just opened.
  const type = types.includes(chosenType) ? chosenType : "전체";
  const words = query.trim().toLocaleLowerCase();
  const visible = scope.filter(exam => (type === "전체" || examType(exam) === type) && `${exam.title} ${exam.description} ${exam.subjectName} ${exam.gradeName} ${exam.semesterName}`.toLocaleLowerCase().includes(words));
  const groups = new Map<string, Exam[]>();
  for (const exam of visible) groups.set(subjectOf(exam), [...groups.get(subjectOf(exam)) ?? [], exam]);
  const subjects = [...groups.entries()].sort(([, a], [, b]) => sorts[sort].subject(a, b));

  // The exams are already on the page, so opening a subject only changes the address. Back returns to the subject cards.
  const go = (href: string) => (event: { preventDefault: () => void }) => {
    event.preventDefault();
    window.history.pushState(null, "", href);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const subjectHref = (id: string) => `?${SUBJECT_PARAM}=${id}`;
  const home = label === "문제" ? "/problems" : "/practice";
  const cards = (items: Exam[]) => <div className="card-grid">{items.toSorted(sorts[sort].exam).map(exam => <ExamCard key={exam.path} exam={exam} />)}</div>;

  return <div className="practice-library" ref={list}>
    {opened && <Link prefetch={false} href={home} onNavigate={go(home)} className="practice-back"><ArrowLeft />전체 과목</Link>}
    <header className="practice-library-header"><div><h1>{opened ? opened.subjectName : label}</h1><p>{opened ? `${opened.gradeName} · ${opened.semesterName}` : intro}</p></div><div className="practice-library-stats"><span><strong><RollingNumber value={visible.length} /></strong>{label}</span>{opened ? <span><strong><RollingNumber value={total(visible)} /></strong>문항</span> : <span><strong><RollingNumber value={groups.size} /></strong>과목</span>}</div></header>
    <div className="practice-library-tools"><div className="practice-filter-tabs" aria-label={`${label} 유형`}>{types.map(item => <button key={item} type="button" aria-pressed={type === item} onClick={() => setType(item)}>{item} <span>{item === "전체" ? scope.length : scope.filter(exam => examType(exam) === item).length}</span></button>)}<TabUnderline active={type} /></div><div className="practice-library-fields">
      <Field label={`${label} 검색`}>{control => <div className="practice-search"><Search /><input {...control} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="이름이나 연도" /></div>}</Field>
      <Field label="정렬">{control => <select {...control} value={sort} onChange={event => setSort(event.target.value as keyof typeof sorts)}>{Object.entries(sorts).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}</select>}</Field>
    </div></div>
    <div aria-live="polite" className="sr-only">검색 결과 {visible.length}개</div>
    {opened ? <>{cards(visible)}<Link prefetch={false} href={subjectPathOf(opened) ?? "/lectures"} className="text-link practice-notes-link">이 과목 강의 노트 보기<ArrowRight /></Link></>
      : words ? subjects.map(([id, items]) => <section className="practice-subject" key={id}>
        <header><div><span>{items[0].gradeName} {items[0].semesterName}</span><h2>{items[0].subjectName}</h2><small>{items.length}개</small></div><Link prefetch={false} href={subjectHref(id)} onNavigate={go(subjectHref(id))}>과목 열기<ArrowRight /></Link></header>
        {cards(items)}
      </section>)
      : <div className="subject-grid">{subjects.map(([id, items]) => <Link prefetch={false} key={id} href={subjectHref(id)} onNavigate={go(subjectHref(id))} data-flip={id} data-cursor="과목 열기" className="subject-card">
        <span className="subject-card-top"><span>{items[0].gradeName} · {items[0].semesterName}</span><ArrowUpRight aria-hidden="true" /></span>
        <strong>{items[0].subjectName}</strong>
        <span className="subject-card-progress"><span className="meta">{label} {items.length}개{total(items) > 0 && ` · ${total(items)}문항`}</span></span>
      </Link>)}</div>}
    {visible.length === 0 && <div className="empty-state">조건에 맞는 {label}가 없습니다. 검색어나 유형을 바꿔 보세요.</div>}
  </div>;
}
