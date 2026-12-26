"use client";

import Link from "next/link";
import { ViewTransition } from "react";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import type { LectureMeta } from "@/types/content";
import { Magnetic } from "@/components/ui/Magnetic";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { useProgress } from "./ProgressProvider";

const key = (lecture: LectureMeta) => lecture.slug.join("/");

/** Completion bar and the next unfinished lecture of one subject. */
export function SubjectProgress({ lectures }: { lectures: LectureMeta[] }) {
  const { progress, ready } = useProgress();
  if (!lectures.length) return null;
  const completed = lectures.filter(lecture => progress[key(lecture)]).length;
  const next = lectures.find(lecture => !progress[key(lecture)]);
  const percent = Math.round(completed / lectures.length * 100);
  return <div className="subject-progress">
    <div className="subject-progress-top"><span className="eyebrow">학습 진행률</span><span className="meta">{ready ? <><RollingNumber value={completed} /> / {lectures.length} 완료 · <RollingNumber value={percent} />%</> : "학습 기록 불러오는 중"}</span></div>
    <div className="progress-track" role="progressbar" aria-label="과목 학습 진행률" aria-valuemin={0} aria-valuemax={lectures.length} aria-valuenow={completed}><span style={{ width: `${percent}%` }} /></div>
    <Magnetic><Link prefetch={false} href={(next ?? lectures[0]).path} className="button primary subject-continue">
      <span><small>{next ? completed ? "이어서 학습" : "첫 강의" : "모두 완료 · 처음부터 복습"}</small>{(next ?? lectures[0]).title}</span>
      <ArrowRight />
    </Link></Magnetic>
  </div>;
}

export function SubjectLectureList({ lectures }: { lectures: LectureMeta[] }) {
  const { progress } = useProgress();
  return <ol className="subject-list">{lectures.map(lecture => {
    const done = progress[key(lecture)];
    return <li key={lecture.path}><ViewTransition name={`doc:${lecture.path}`} share="morph" default="none"><Link prefetch={false} href={lecture.path} data-cursor={done ? "다시 보기" : "강의 열기"} className={`subject-row${done ? " done" : ""}`}>
      <span className="subject-row-order">{String(lecture.order).padStart(2, "0")}</span>
      <span className="subject-row-body"><strong>{lecture.title}</strong>{lecture.description && <span>{lecture.description}</span>}</span>
      <span className="subject-row-status">{done ? <><Check />완료</> : <ArrowUpRight aria-hidden="true" />}</span>
    </Link></ViewTransition></li>;
  })}</ol>;
}
