"use client";

import { Bookmark, BookOpenText, Highlighter, MessageSquareText, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { gradeShortAnswer, type ShortAnswerKey } from "@/lib/short-answer";
import { listStudyRecords, removeStudyRecord, saveStudyRecord, type QuizResult, type StudyColor, type StudyRecord } from "@/lib/study-store";

type SelectionInfo = { blockId: string; text: string; startOffset: number; endOffset: number; x: number; y: number };
const colors: StudyColor[] = ["yellow", "blue", "red", "green", "purple"];

function quizElements(root: HTMLElement, quizId: string) {
  const escaped = CSS.escape(quizId);
  return {
    quiz: root.querySelector<HTMLElement>(`.study-quiz-mcq[data-quiz-id="${escaped}"]`),
    choices: [...root.querySelectorAll<HTMLButtonElement>(`[data-quiz-id="${escaped}"][data-quiz-choice]`)],
    confirm: root.querySelector<HTMLButtonElement>(`[data-quiz-id="${escaped}"][data-quiz-confirm]`),
    feedback: root.querySelector<HTMLElement>(`[data-quiz-id="${escaped}"][data-quiz-feedback]`),
  };
}

function selectQuizChoice(root: HTMLElement, quizId: string, choice: string) {
  const elements = quizElements(root, quizId);
  for (const button of elements.choices) {
    const selected = button.dataset.quizChoice === choice;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
    button.classList.remove("correct", "wrong");
  }
  elements.quiz?.classList.remove("answered", "is-correct", "is-wrong");
  if (elements.confirm) { elements.confirm.disabled = false; elements.confirm.textContent = "정답 확인"; }
  if (elements.feedback) { elements.feedback.textContent = "선택을 확인해 보세요."; elements.feedback.className = "study-quiz-feedback"; }
}

function revealQuizResult(root: HTMLElement, quizId: string, choice: string) {
  const elements = quizElements(root, quizId);
  const answer = elements.quiz?.dataset.quizAnswer;
  if (!answer) return undefined;
  const correct = choice === answer;
  for (const button of elements.choices) {
    button.classList.toggle("correct", button.dataset.quizChoice === answer);
    button.classList.toggle("wrong", button.dataset.quizChoice === choice && !correct);
  }
  elements.quiz?.classList.add("answered", correct ? "is-correct" : "is-wrong");
  if (elements.confirm) elements.confirm.textContent = "다시 확인";
  if (elements.feedback) {
    elements.feedback.textContent = correct ? `정답입니다. ${answer}번` : `오답입니다. 정답은 ${answer}번입니다.`;
    elements.feedback.className = `study-quiz-feedback ${correct ? "correct" : "wrong"}`;
  }
  return correct ? "correct" as const : "wrong" as const;
}

function shortElements(root: HTMLElement, quizId: string) {
  const quiz = root.querySelector<HTMLElement>(`.study-quiz-short[data-quiz-id="${CSS.escape(quizId)}"]`);
  if (!quiz) return undefined;
  return {
    quiz,
    inputs: [...quiz.querySelectorAll<HTMLInputElement>("[data-quiz-input]")],
    confirm: quiz.querySelector<HTMLButtonElement>("[data-quiz-confirm]"),
    feedback: quiz.querySelector<HTMLElement>("[data-quiz-feedback]"),
  };
}

/** Back to "not checked yet", keeping what is typed. */
function resetShortAnswer(root: HTMLElement, quizId: string) {
  const elements = shortElements(root, quizId);
  if (!elements) return;
  const { quiz, inputs, confirm, feedback } = elements;
  const filled = inputs.some(input => input.value.trim());
  quiz.classList.remove("answered", "is-correct", "is-wrong");
  for (const input of inputs) { input.classList.remove("correct", "wrong"); input.removeAttribute("aria-invalid"); }
  if (confirm) { confirm.disabled = !filled; confirm.textContent = "정답 확인"; }
  if (feedback) { feedback.textContent = filled ? "Enter나 정답 확인을 눌러 보세요." : "답을 입력해 주세요."; feedback.className = "study-quiz-feedback"; }
}

/** Grades what is typed. A saved result wins, so a student can overrule the grader with 맞음 · 헷갈림 · 틀림. */
function revealShortAnswer(root: HTMLElement, quizId: string, saved?: QuizResult) {
  const elements = shortElements(root, quizId);
  if (!elements) return undefined;
  const { quiz, inputs, confirm, feedback } = elements;
  const marks = gradeShortAnswer(JSON.parse(quiz.dataset.quizKey!) as ShortAnswerKey, inputs.map(input => input.value));
  const graded = marks.every(Boolean) ? "correct" as const : "wrong" as const;
  const result = saved ?? graded;
  inputs.forEach((input, index) => {
    const correct = result === "correct" || marks[index];
    input.classList.toggle("correct", correct); input.classList.toggle("wrong", !correct);
    input.setAttribute("aria-invalid", String(!correct));
  });
  quiz.classList.add("answered"); quiz.classList.toggle("is-correct", result === "correct"); quiz.classList.toggle("is-wrong", result !== "correct");
  if (confirm) { confirm.disabled = false; confirm.textContent = "다시 확인"; }
  if (feedback) {
    const verdict = result !== graded ? `직접 ${result === "correct" ? "맞음" : result === "unsure" ? "헷갈림" : "틀림"}으로 표시했습니다.`
      : result === "correct" ? "정답입니다." : marks.some(Boolean) ? `오답입니다. ${marks.length}개 중 ${marks.filter(Boolean).length}개를 맞혔습니다.` : "오답입니다.";
    feedback.textContent = `${verdict} 정답: ${quiz.dataset.quizKeyText}`;
    feedback.className = `study-quiz-feedback ${result === "correct" ? "correct" : "wrong"}`;
  }
  return result;
}

function savedValues(choice: string): string[] {
  try { const values: unknown = JSON.parse(choice); return Array.isArray(values) ? values.map(String) : []; } catch { return []; }
}

function textRange(block: Element, start: number, end: number) {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let offset = 0, startSet = false, node: Node | null;
  while ((node = walker.nextNode())) {
    const next = offset + (node.textContent?.length ?? 0);
    if (!startSet && start <= next) { range.setStart(node, Math.max(0, start - offset)); startSet = true; }
    if (startSet && end <= next) { range.setEnd(node, Math.max(0, end - offset)); return range; }
    offset = next;
  }
  return undefined;
}

export function StudyWorkspace({ documentPath, children }: { documentPath: string; children: React.ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [records, setRecords] = useState<StudyRecord[]>([]);
  const [selection, setSelection] = useState<SelectionInfo>();
  const [memoSelection, setMemoSelection] = useState<SelectionInfo>();
  const [memoText, setMemoText] = useState("");
  const [panelOpen, setPanelOpen] = useState(false);
  const [activeBlockId, setActiveBlockId] = useState("");

  const reload = useCallback(async () => setRecords(await listStudyRecords(documentPath)), [documentPath]);
  useEffect(() => {
    let cancelled = false;
    void listStudyRecords(documentPath).then(next => { if (!cancelled) setRecords(next); });
    return () => { cancelled = true; };
  }, [documentPath]);
  useEffect(() => {
    const refresh = () => { void reload(); };
    window.addEventListener("hjs-bookmark-change", refresh);
    return () => window.removeEventListener("hjs-bookmark-change", refresh);
  }, [reload]);
  useEffect(() => {
    const id = "hjs-study-highlight-styles";
    if (document.getElementById(id)) return;
    const style = document.createElement("style");
    style.id = id;
    style.textContent = "::highlight(hjs-yellow){background:#fde04799}::highlight(hjs-blue){background:#60a5fa70}::highlight(hjs-red){background:#f8717170}::highlight(hjs-green){background:#4ade8070}::highlight(hjs-purple){background:#c084fc70}";
    document.head.appendChild(style);
  }, []);

  useEffect(() => {
    const highlights = (CSS as typeof CSS & { highlights?: Map<string, Highlight> }).highlights;
    if (!highlights || !rootRef.current) return;
    for (const color of colors) highlights.delete(`hjs-${color}`);
    for (const color of colors) {
      const ranges = records.filter(record => record.type === "highlight" && record.color === color).flatMap(record => {
        let block = rootRef.current?.querySelector(`[data-block-id="${CSS.escape(record.blockId)}"]`);
        if (!block && record.selectedText) block = [...(rootRef.current?.querySelectorAll("[data-block-id]") ?? [])].find(candidate => candidate.textContent?.includes(record.selectedText!)) ?? null;
        const range = block && record.startOffset !== undefined && record.endOffset !== undefined ? textRange(block, record.startOffset, record.endOffset) : undefined;
        return range ? [range] : [];
      });
      if (ranges.length) highlights.set(`hjs-${color}`, new Highlight(...ranges));
    }
    return () => { for (const color of colors) highlights.delete(`hjs-${color}`); };
  }, [records]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    root.querySelectorAll(".has-study-memo,.has-study-bookmark").forEach(element => element.classList.remove("has-study-memo", "has-study-bookmark"));
    root.querySelectorAll<HTMLButtonElement>("[data-quiz-result]").forEach(button => { button.classList.remove("selected"); button.setAttribute("aria-pressed", "false"); });
    root.querySelectorAll<HTMLButtonElement>("[data-quiz-choice]").forEach(button => { button.classList.remove("selected", "correct", "wrong"); button.setAttribute("aria-pressed", "false"); });
    root.querySelectorAll<HTMLElement>(".study-quiz-mcq").forEach(quiz => quiz.classList.remove("answered", "is-correct", "is-wrong"));
    root.querySelectorAll<HTMLButtonElement>(".study-quiz-mcq [data-quiz-confirm]").forEach(button => { button.disabled = true; button.textContent = "정답 확인"; });
    root.querySelectorAll<HTMLElement>(".study-quiz-mcq [data-quiz-feedback]").forEach(feedback => { feedback.textContent = "보기를 선택해 주세요."; feedback.className = "study-quiz-feedback"; });
    root.querySelectorAll<HTMLElement>(".study-quiz-short").forEach(quiz => resetShortAnswer(root, quiz.dataset.quizId!));
    root.querySelectorAll<HTMLButtonElement>("[data-card-result]").forEach(button => { button.classList.remove("selected"); button.setAttribute("aria-pressed", "false"); });
    for (const record of records) {
      if (record.type === "memo" || record.type === "bookmark") root.querySelector(`[data-block-id="${CSS.escape(record.blockId)}"]`)?.classList.add(`has-study-${record.type}`);
      if (record.type === "quiz" && record.quizResult) {
        const button = root.querySelector<HTMLButtonElement>(`[data-quiz-id="${CSS.escape(record.blockId)}"][data-quiz-result="${record.quizResult}"]`);
        button?.classList.add("selected"); button?.setAttribute("aria-pressed", "true");
        const short = shortElements(root, record.blockId);
        if (short) {
          const values = savedValues(record.quizChoice ?? "");
          // Reloading records after another answer must not overwrite what is being typed here.
          if (values.length && short.inputs.every((input, index) => !input.value || input.value === values[index])) {
            short.inputs.forEach((input, index) => { input.value = values[index] ?? ""; });
            revealShortAnswer(root, record.blockId, record.quizResult);
          }
        } else if (record.quizChoice) { selectQuizChoice(root, record.blockId, record.quizChoice); revealQuizResult(root, record.blockId, record.quizChoice); }
      }
      if (record.type === "flashcard" && record.quizResult) {
        const button = root.querySelector<HTMLButtonElement>(`[data-card-id="${CSS.escape(record.blockId)}"][data-card-result="${record.quizResult}"]`);
        button?.classList.add("selected"); button?.setAttribute("aria-pressed", "true");
      }
    }
  }, [records]);

  useEffect(() => {
    const blockId = new URLSearchParams(window.location.search).get("studyBlock");
    if (blockId) setTimeout(() => rootRef.current?.querySelector(`[data-block-id="${CSS.escape(blockId)}"], [data-quiz-id="${CSS.escape(blockId)}"], [data-card-id="${CSS.escape(blockId)}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
  }, []);

  const captureSelection = () => {
    const selected = window.getSelection();
    if (!selected || selected.isCollapsed || !selected.rangeCount || !rootRef.current) { setSelection(undefined); return; }
    const range = selected.getRangeAt(0);
    const startElement = range.startContainer.parentElement;
    const endElement = range.endContainer.parentElement;
    const block = startElement?.closest<HTMLElement>("[data-block-id]");
    if (!block || block !== endElement?.closest("[data-block-id]") || !rootRef.current.contains(block)) { setSelection(undefined); return; }
    const before = document.createRange(); before.selectNodeContents(block); before.setEnd(range.startContainer, range.startOffset);
    const through = document.createRange(); through.selectNodeContents(block); through.setEnd(range.endContainer, range.endOffset);
    const rect = range.getBoundingClientRect();
    setSelection({ blockId: block.dataset.blockId!, text: selected.toString().trim(), startOffset: before.toString().length, endOffset: through.toString().length, x: rect.left + rect.width / 2, y: rect.top });
    setActiveBlockId(block.dataset.blockId!);
  };

  const addHighlight = async (color: StudyColor) => {
    if (!selection?.text) return;
    const now = new Date().toISOString();
    await saveStudyRecord({ id: crypto.randomUUID(), documentPath, blockId: selection.blockId, type: "highlight", selectedText: selection.text, startOffset: selection.startOffset, endOffset: selection.endOffset, color, createdAt: now, updatedAt: now });
    window.getSelection()?.removeAllRanges(); setSelection(undefined); await reload(); setPanelOpen(true);
  };

  const openMemoDialog = () => {
    if (!selection?.text) return;
    setMemoSelection(selection);
    setMemoText("");
    setSelection(undefined);
    window.getSelection()?.removeAllRanges();
  };

  const closeMemoDialog = () => { setMemoSelection(undefined); setMemoText(""); };

  const saveMemo = async () => {
    const memo = memoText.trim();
    if (!memoSelection || !memo) return;
    const now = new Date().toISOString();
    await saveStudyRecord({ id: crypto.randomUUID(), documentPath, blockId: memoSelection.blockId, type: "memo", selectedText: memoSelection.text, startOffset: memoSelection.startOffset, endOffset: memoSelection.endOffset, memo, createdAt: now, updatedAt: now });
    closeMemoDialog();
    await reload();
    setPanelOpen(true);
  };

  const addBookmark = async () => {
    if (!activeBlockId || records.some(record => record.type === "bookmark" && record.blockId === activeBlockId)) return;
    const block = rootRef.current?.querySelector(`[data-block-id="${CSS.escape(activeBlockId)}"]`);
    const now = new Date().toISOString();
    await saveStudyRecord({ id: crypto.randomUUID(), documentPath, blockId: activeBlockId, type: "bookmark", selectedText: block?.textContent?.trim().slice(0, 120), createdAt: now, updatedAt: now });
    await reload(); setPanelOpen(true);
  };

  const setQuizResult = async (quizId: string, result: QuizResult, quizChoice?: string) => {
    const id = `quiz:${documentPath}:${quizId}`;
    const previous = records.find(record => record.id === id);
    const now = new Date().toISOString();
    await saveStudyRecord({ id, documentPath, blockId: quizId, type: "quiz", quizResult: result, ...(quizChoice || previous?.quizChoice ? { quizChoice: quizChoice ?? previous?.quizChoice } : {}), createdAt: previous?.createdAt ?? now, updatedAt: now });
    await reload();
  };

  const setCardResult = async (cardId: string, result: QuizResult) => {
    const id = `flashcard:${documentPath}:${cardId}`;
    const previous = records.find(record => record.id === id);
    const now = new Date().toISOString();
    await saveStudyRecord({ id, documentPath, blockId: cardId, type: "flashcard", quizResult: result, createdAt: previous?.createdAt ?? now, updatedAt: now });
    await reload();
  };

  const handleClick = (event: React.MouseEvent) => {
    const target = event.target as HTMLElement;
    const choiceButton = target.closest<HTMLButtonElement>("[data-quiz-choice]");
    if (choiceButton && rootRef.current) { selectQuizChoice(rootRef.current, choiceButton.dataset.quizId!, choiceButton.dataset.quizChoice!); return; }
    const confirmButton = target.closest<HTMLButtonElement>("[data-quiz-confirm]");
    if (confirmButton && rootRef.current) {
      const quizId = confirmButton.dataset.quizId!;
      const short = shortElements(rootRef.current, quizId);
      if (short) {
        const result = revealShortAnswer(rootRef.current, quizId);
        if (result) void setQuizResult(quizId, result, JSON.stringify(short.inputs.map(input => input.value.trim())));
        return;
      }
      const selected = rootRef.current.querySelector<HTMLButtonElement>(`[data-quiz-id="${CSS.escape(quizId)}"][data-quiz-choice].selected`);
      if (!selected) return;
      const choice = selected.dataset.quizChoice!;
      const result = revealQuizResult(rootRef.current, quizId, choice);
      if (result) void setQuizResult(quizId, result, choice);
      return;
    }
    const resultButton = target.closest<HTMLButtonElement>("[data-quiz-result]");
    if (resultButton) { void setQuizResult(resultButton.dataset.quizId!, resultButton.dataset.quizResult as QuizResult); return; }
    const cardButton = target.closest<HTMLButtonElement>("[data-card-result]");
    if (cardButton) { void setCardResult(cardButton.dataset.cardId!, cardButton.dataset.cardResult as QuizResult); return; }
    const blank = target.closest<HTMLButtonElement>(".study-blank");
    if (blank) { blank.classList.toggle("revealed"); blank.setAttribute("aria-expanded", String(blank.classList.contains("revealed"))); return; }
    const block = target.closest<HTMLElement>("[data-block-id]");
    if (block) setActiveBlockId(block.dataset.blockId ?? "");
  };

  const handleInput = (event: React.FormEvent) => {
    const input = (event.target as HTMLElement).closest<HTMLInputElement>("[data-quiz-input]");
    if (input && rootRef.current) resetShortAnswer(rootRef.current, input.dataset.quizId!);
  };

  // Enter moves to the next empty box of the question, then checks it. Enter that ends a Korean composition does neither.
  const handleKeyDown = (event: React.KeyboardEvent) => {
    const input = (event.target as HTMLElement).closest<HTMLInputElement>("[data-quiz-input]");
    if (!input || !rootRef.current || event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    const elements = shortElements(rootRef.current, input.dataset.quizId!);
    const empty = input.value.trim() ? elements?.inputs.find(other => !other.value.trim()) : undefined;
    if (empty) empty.focus(); else elements?.confirm?.click();
  };

  const remove = async (id: string) => { await removeStudyRecord(id); await reload(); };
  const jump = (record: StudyRecord) => rootRef.current?.querySelector(`[data-block-id="${CSS.escape(record.blockId)}"], [data-quiz-id="${CSS.escape(record.blockId)}"], [data-card-id="${CSS.escape(record.blockId)}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });

  return <div ref={rootRef} className="study-workspace" onMouseUp={captureSelection} onTouchEnd={() => setTimeout(captureSelection, 0)} onClick={handleClick} onInput={handleInput} onKeyDown={handleKeyDown}>
    <div data-study-content>{children}</div>
    <div className="study-floating-actions"><button type="button" onClick={() => setPanelOpen(true)}><BookOpenText size={16} />학습 도구{records.length > 0 && <span>{records.length}</span>}</button><button type="button" disabled={!activeBlockId} onClick={addBookmark} title="마지막으로 선택한 문단 북마크"><Bookmark size={16} />북마크</button></div>
    {selection && <div className="selection-toolbar" style={{ left: selection.x, top: selection.y }} role="toolbar" aria-label="선택 영역 학습 도구">{colors.map(color => <button key={color} className={`selection-color ${color}`} aria-label={`${color} 형광펜`} onClick={() => void addHighlight(color)} />)}<button aria-label="메모 추가" onClick={openMemoDialog}><MessageSquareText size={15} /></button><button aria-label="선택 메뉴 닫기" onClick={() => setSelection(undefined)}><X size={15} /></button></div>}
    {memoSelection && <><button type="button" className="memo-dialog-overlay" onClick={closeMemoDialog} aria-label="메모 작성 취소" /><section className="memo-dialog" role="dialog" aria-modal="true" aria-labelledby="memo-dialog-title" aria-describedby="memo-dialog-description" onKeyDown={event => { if (event.key === "Escape") closeMemoDialog(); if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) { event.preventDefault(); void saveMemo(); } }}>
      <header><div className="memo-dialog-icon"><MessageSquareText size={18} /></div><div><h2 id="memo-dialog-title">메모 남기기</h2></div><button type="button" onClick={closeMemoDialog} aria-label="메모 작성 창 닫기"><X size={18} /></button></header>
      <p id="memo-dialog-description">선택한 문장에 생각, 질문 또는 암기할 내용을 기록하세요.</p>
      <blockquote>{memoSelection.text}</blockquote>
      <label htmlFor="study-memo">메모 내용</label>
      <textarea id="study-memo" autoFocus maxLength={500} value={memoText} onChange={event => setMemoText(event.target.value)} placeholder="예: 시험 전에 상태 변화 방향을 다시 확인하기" />
      <div className="memo-dialog-footer"><span>{memoText.length} / 500 · Ctrl(⌘) + Enter로 저장</span><div><button type="button" className="memo-cancel" onClick={closeMemoDialog}>취소</button><button type="button" className="memo-save" disabled={!memoText.trim()} onClick={() => void saveMemo()}>메모 저장</button></div></div>
    </section></>}
    <aside className={`study-panel${panelOpen ? " open" : ""}`} aria-hidden={!panelOpen}><header><div><strong>학습 도구</strong><span>이 브라우저에 자동 저장됩니다.</span></div><button onClick={() => setPanelOpen(false)} aria-label="학습 패널 닫기"><X size={18} /></button></header><div className="study-panel-content">
      {records.length === 0 ? <p className="study-empty"><Highlighter size={20} />문장을 드래그해 형광펜이나 메모를 남기고, 문단을 선택해 북마크하세요.</p> : records.map(record => <article key={record.id} className={`study-record ${record.type}`}><button className="study-record-main" onClick={() => jump(record)}><span>{record.type === "highlight" ? `${record.color} 형광펜` : record.type === "memo" ? "메모" : record.type === "bookmark" ? "북마크" : `${record.type === "flashcard" ? "카드" : "문제"}: ${record.quizResult === "correct" ? "맞음" : record.quizResult === "unsure" ? "헷갈림" : "틀림"}`}</span>{record.selectedText && <q>{record.selectedText}</q>}{record.memo && <p>{record.memo}</p>}</button><button className="study-record-delete" onClick={() => void remove(record.id)} aria-label="학습 기록 삭제"><Trash2 size={14} /></button></article>)}
    </div></aside><button className={`study-panel-overlay${panelOpen ? " open" : ""}`} onClick={() => setPanelOpen(false)} aria-label="학습 패널 닫기" />
  </div>;
}
