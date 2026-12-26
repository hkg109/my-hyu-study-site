"use client";

import Link from "next/link";
import { Bookmark, Brain, GripVertical, Highlighter, ListFilter, MessageSquareText } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Field } from "@/components/ui/Field";
import { Popover } from "@/components/ui/Popover";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { useFlip } from "@/components/ui/useFlip";
import { useReorder } from "@/components/ui/useReorder";
import { moveVisible, parseOrder, REVIEW_ORDER_KEY, REVIEW_SORTS, sortRecords, type ReviewSort } from "@/lib/review-order";
import { listAllStudyRecords, type StudyRecord } from "@/lib/study-store";

type DocumentMeta = { path: string; title: string; grade: string; semester: string; subject: string };
const label = (record: StudyRecord) => record.type === "highlight" ? "형광펜" : record.type === "memo" ? "메모" : record.type === "bookmark" ? "북마크" : record.type === "flashcard" ? "플래시카드" : "확인 문제";
const colorNames: Record<string, string> = { yellow: "노랑", blue: "파랑", red: "빨강", green: "초록", purple: "보라" };
const noFilters = { grade: "", semester: "", subject: "", type: "", color: "" };

export function ReviewDashboard({ documents }: { documents: DocumentMeta[] }) {
  const [records, setRecords] = useState<StudyRecord[]>([]);
  const [filters, setFilters] = useState(noFilters);
  const [sort, setSort] = useState<ReviewSort>("priority");
  const [order, setOrder] = useState<string[]>([]);
  const list = useRef<HTMLElement>(null);
  useFlip(list);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const saved = parseOrder(localStorage.getItem(REVIEW_ORDER_KEY));
        if (saved.length) { setOrder(saved); setSort("custom"); }
      } catch { /* The default order works without storage. */ }
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => { let cancelled = false; void listAllStudyRecords().then(value => { if (!cancelled) setRecords(value); }); return () => { cancelled = true; }; }, []);
  const metadata = useMemo(() => new Map(documents.map(document => [document.path, document])), [documents]);
  const options = (key: "grade" | "semester" | "subject") => [...new Set(documents.map(document => document[key]))].sort();
  const ordered = sortRecords(records, sort, order);
  const visible = ordered.filter(record => {
    const document = metadata.get(record.documentPath);
    return document && (!filters.grade || document.grade === filters.grade) && (!filters.semester || document.semester === filters.semester) && (!filters.subject || document.subject === filters.subject) && (!filters.type || record.type === filters.type) && (!filters.color || record.color === filters.color);
  });
  // Moving a card fixes the whole order as it is now and switches to the hand-made one.
  const move = (id: string, to: number) => {
    const next = moveVisible(ordered.map(record => record.id), visible.map(record => record.id), id, to);
    setOrder(next); setSort("custom");
    try { localStorage.setItem(REVIEW_ORDER_KEY, JSON.stringify(next)); } catch { /* The order still holds on this page. */ }
  };
  const startDrag = useReorder(list, move);
  const stats = { all: records.length, wrong: records.filter(record => record.quizResult === "wrong").length, unsure: records.filter(record => record.quizResult === "unsure").length, mastered: records.filter(record => record.quizResult === "correct").length };
  const active = Object.values(filters).filter(Boolean).length;
  const update = (key: keyof typeof filters, value: string) => setFilters(current => ({ ...current, [key]: value }));
  return <div className="review-page"><header className="review-header"><h1>복습 노트</h1><p>중요하게 표시한 내용과 다시 볼 문제를 과목별로 모았습니다.</p></header>
    <section className="review-stats" aria-label="학습 통계"><div><strong><RollingNumber value={stats.all} /></strong><span>전체 기록</span></div><div><strong><RollingNumber value={stats.wrong} /></strong><span>다시 학습</span></div><div><strong><RollingNumber value={stats.unsure} /></strong><span>헷갈림</span></div><div><strong><RollingNumber value={stats.mastered} /></strong><span>알고 있음</span></div></section>
    <section className="review-filters" aria-label="정렬과 필터">
      <Field label="정렬">{control => <select {...control} value={sort} onChange={event => setSort(event.target.value as ReviewSort)}>{Object.entries(REVIEW_SORTS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select>}</Field>
      <Popover trigger={<><ListFilter />필터{active > 0 && <b><RollingNumber value={active} /></b>}</>} triggerClassName="button" className="form">
        {(["grade", "semester", "subject"] as const).map(key => <Field key={key} label={{ grade: "학년", semester: "학기", subject: "과목" }[key]}>{control => <select {...control} value={filters[key]} onChange={event => update(key, event.target.value)}><option value="">전체</option>{options(key).map(value => <option key={value}>{value}</option>)}</select>}</Field>)}
        <Field label="기록 유형">{control => <select {...control} value={filters.type} onChange={event => update("type", event.target.value)}><option value="">전체</option><option value="highlight">형광펜</option><option value="memo">메모</option><option value="bookmark">북마크</option><option value="quiz">확인 문제</option><option value="flashcard">플래시카드</option></select>}</Field>
        <Field label="형광펜 색">{control => <select {...control} value={filters.color} onChange={event => update("color", event.target.value)}><option value="">전체</option>{Object.entries(colorNames).map(([color, name]) => <option key={color} value={color}>{name}</option>)}</select>}</Field>
        <button type="button" className="button" disabled={!active} onClick={() => setFilters(noFilters)}>필터 모두 지우기</button>
      </Popover>
    </section>
    <section className="review-list" ref={list} aria-label="복습할 기록">{visible.length === 0 ? <div className="review-empty"><Brain /><h2>복습할 기록이 없습니다.</h2><p>강의 노트에서 형광펜, 메모, 북마크를 남기거나 문제를 풀어 보세요.</p></div> : visible.map((record, index) => { const document = metadata.get(record.documentPath)!; const Icon = record.type === "highlight" ? Highlighter : record.type === "memo" ? MessageSquareText : record.type === "bookmark" ? Bookmark : Brain; return <article key={record.id} data-flip={record.id} className={`review-card ${record.quizResult ?? ""}`}><button type="button" className="icon-button review-handle" aria-label={`${document.title} ${label(record)} 순서 바꾸기, 현재 ${index + 1}번째. 위아래 화살표로 옮깁니다`} data-tooltip="끌거나 ↑↓로 순서 바꾸기" onPointerDown={event => startDrag(event, record.id)} onKeyDown={event => { const to = index + (event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0); if (to !== index && to >= 0 && to < visible.length) { event.preventDefault(); move(record.id, to); const handle = event.currentTarget; requestAnimationFrame(() => { handle.focus(); handle.closest("article")?.scrollIntoView({ block: "nearest" }); }); } }}><GripVertical /></button><Link href={`${record.documentPath}?studyBlock=${encodeURIComponent(record.blockId)}`} data-cursor="이 부분으로 이동"><Icon /><div><span className="review-card-meta">{document.grade} · {document.semester} · {document.subject} · {label(record)}</span><h2>{document.title}</h2>{record.selectedText && <q>{record.selectedText}</q>}{record.memo && <p>{record.memo}</p>}{record.quizResult && <strong>{record.quizResult === "wrong" ? "다시 학습" : record.quizResult === "unsure" ? "헷갈림" : "알고 있음"}</strong>}</div></Link></article>; })}</section>
  </div>;
}
