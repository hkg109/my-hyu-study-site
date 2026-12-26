"use client";

import { useEffect, useState, ViewTransition } from "react";
import { Field } from "@/components/ui/Field";
import { useAdmin } from "@/components/admin/AdminContext";
import { NOTE_TITLE_EVENT, PRACTICE_METADATA_EVENT, saveNoteTitle, savePracticeMetadata } from "@/lib/note-draft";
import type { ContentDocument } from "@/types/content";

export function LectureHeader({ lecture, total, hideDescription = false }: { lecture: ContentDocument; total?: number; hideDescription?: boolean }) {
  const { isAdmin } = useAdmin();
  const [title, setTitle] = useState(lecture.title);
  const [description, setDescription] = useState(lecture.description);

  useEffect(() => {
    const syncTitle = (event: Event) => {
      const detail = (event as CustomEvent<{ path: string; title: string }>).detail;
      if (detail.path === lecture.path) setTitle(detail.title);
    };
    window.addEventListener(NOTE_TITLE_EVENT, syncTitle);
    const syncPracticeMetadata = (event: Event) => {
      const detail = (event as CustomEvent<{ path: string; title: string; description: string }>).detail;
      if (detail.path === lecture.path) { setTitle(detail.title); setDescription(detail.description); }
    };
    window.addEventListener(PRACTICE_METADATA_EVENT, syncPracticeMetadata);
    return () => {
      window.removeEventListener(NOTE_TITLE_EVENT, syncTitle);
      window.removeEventListener(PRACTICE_METADATA_EVENT, syncPracticeMetadata);
    };
  }, [lecture.path]);

  const updateTitle = (nextTitle: string) => {
    setTitle(nextTitle);
    if (lecture.kind === "practice") savePracticeMetadata(lecture.path, { title: nextTitle, description });
    else saveNoteTitle(lecture.path, nextTitle);
  };

  const updateDescription = (nextDescription: string) => {
    setDescription(nextDescription);
    savePracticeMetadata(lecture.path, { title, description: nextDescription });
  };

  return <ViewTransition name={`doc:${lecture.path}`} share="morph" default="none"><header className="lecture-header" id="document-start">
    <div className="eyebrow">{lecture.kind === "lectures" ? `${String(lecture.order).padStart(2, "0")} / ${String(total ?? 0).padStart(2, "0")}` : `족보 ${String(lecture.order).padStart(2, "0")}`}</div>
    {isAdmin ? <><Field label="제목" error={title.trim() ? undefined : "제목이 비어 있으면 저장되지 않습니다."}>{control => <input {...control} className="admin-title-input" value={title} maxLength={120} onChange={event => updateTitle(event.target.value)} />}</Field><h1 className="admin-print-title">{title}</h1></> : <h1>{title}</h1>}
    {!hideDescription && (isAdmin && lecture.kind === "practice" ? <Field label="설명">{control => <textarea {...control} className="admin-description-input" rows={2} value={description} maxLength={300} onChange={event => updateDescription(event.target.value)} />}</Field> : <p className="lead">{description}</p>)}
    {lecture.kind !== "practice" && <div className="lecture-metadata">{lecture.duration && <span>읽는 시간 약 {lecture.duration}분</span>}{lecture.difficulty && <span>{{ Beginner: "입문", Intermediate: "중급", Advanced: "심화" }[lecture.difficulty]}</span>}<span>{lecture.subjectName}</span></div>}
  </header></ViewTransition>;
}
