"use client";

import Link from "next/link";
import { ViewTransition } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import type { LectureMeta } from "@/types/content";
import { useProgress } from "./ProgressProvider";

export function LectureCard({ lecture, showDescription = true }: { lecture: LectureMeta; showDescription?: boolean }) {
  const { progress } = useProgress();
  const complete = lecture.kind === "lectures" && progress[lecture.slug.join("/")];
  // The same name on the document header lets the card grow into the page it opens.
  return <ViewTransition name={`doc:${lecture.path}`} share="morph" default="none"><Link prefetch={false} href={lecture.path} data-cursor={complete ? "다시 보기" : "강의 열기"} className={`lecture-card ${showDescription ? "" : "compact"}`}>
    <div className="card-meta"><span>{String(lecture.order).padStart(2, "0")}</span><span>{complete ? <span className="completed"><Check />완료</span> : lecture.kind === "practice" ? "족보" : "강의"}</span></div>
    <div className="card-title"><h3>{lecture.title}</h3><ArrowUpRight /></div>
    {showDescription && <p>{lecture.description}</p>}
    <div className="tag-list">{lecture.tags?.slice(0, 3).map(tag => <span key={tag}>#{tag}</span>)}</div>
  </Link></ViewTransition>;
}
