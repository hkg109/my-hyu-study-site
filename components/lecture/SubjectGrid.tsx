"use client";

import Link from "next/link";
import { ViewTransition } from "react";
import { ArrowUpRight } from "lucide-react";
import type { SubjectSummary } from "@/lib/subjects";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { isProblemsPath } from "@/lib/access-paths";
import { useProgress } from "./ProgressProvider";

/** Subjects grouped by grade and semester, each with its own completion bar. */
export function SubjectGrid({ subjects }: { subjects: SubjectSummary[] }) {
  const { progress, ready } = useProgress();
  const groups = new Map<string, { label: string; subjects: SubjectSummary[] }>();
  for (const subject of subjects) {
    const id = `${subject.gradeId}/${subject.semesterId}`;
    const group = groups.get(id) ?? { label: `${subject.gradeName} · ${subject.semesterName}`, subjects: [] };
    group.subjects.push(subject);
    groups.set(id, group);
  }
  return <div className="subject-groups">{[...groups.entries()].map(([id, group]) => <section className="subject-group" key={id}>
    <h3>{group.label}</h3>
    <div className="subject-grid">{group.subjects.map(subject => {
      const total = subject.lectures.length;
      const done = subject.lectures.filter(lecture => progress[lecture.slug.join("/")]).length;
      const problems = subject.exams.filter(exam => isProblemsPath(exam.path)).length;
      const exams = subject.exams.length - problems;
      return <ViewTransition name={`subject:${subject.path}`} share="morph" default="none" key={subject.path}><Link prefetch={false} href={total ? subject.path : `${subject.path}#practice`} data-cursor="과목 열기" className="subject-card">
        <span className="subject-card-top"><span>{[total && `강의 ${total}`, exams > 0 && `족보 ${exams}`, problems > 0 && `문제 ${problems}`].filter(Boolean).join(" · ")}</span><ArrowUpRight aria-hidden="true" /></span>
        <strong>{subject.subjectName}</strong>
        {total > 0 ? <span className="subject-card-progress">
          <span className="progress-track" role="progressbar" aria-label={`${subject.subjectName} 진행률`} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}><span style={{ width: `${done / total * 100}%` }} /></span>
          <span className="meta">{ready ? done === total ? "모두 완료" : <><RollingNumber value={done} /> / {total} 완료</> : " "}</span>
        </span> : <span className="subject-card-progress"><span className="meta">족보만 있는 과목</span></span>}
      </Link></ViewTransition>;
    })}</div>
  </section>)}</div>;
}
