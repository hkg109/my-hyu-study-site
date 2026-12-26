"use client";

import { Bookmark, BookOpenText, Highlighter, MessageSquareText, Trash2, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFeedback } from "@/components/ui/Feedback";
import { Field } from "@/components/ui/Field";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { useDragDismiss } from "@/components/ui/useDragDismiss";
import { useFlip } from "@/components/ui/useFlip";
import { fadeOut, scrollBehavior } from "@/lib/motion";
import { gradeShortAnswer, type ShortAnswerKey } from "@/lib/short-answer";
import { listStudyRecords, removeStudyRecord, saveStudyRecord, type QuizResult, type StudyColor, type StudyRecord } from "@/lib/study-store";

type SelectionInfo = { blockId: string; text: string; startOffset: number; endOffset: number; x: number; y: number };
const colors: StudyColor[] = ["yellow", "blue", "red", "green", "purple"];
const colorNames: Record<StudyColor, string> = { yellow: "노란", blue: "파란", red: "빨간", green: "초록", purple: "보라" };
const anchorOf = (blockId: string) => { const id = CSS.escape(blockId); return `[data-block-id="${id}"], [data-quiz-id="${id}"], [data-card-id="${id}"]`; };

const recordLabel = (record: StudyRecord) => record.type === "highlight" ? `${colorNames[record.color ?? "yellow"]} 형광펜` : record.type === "memo" ? "메모" : record.type === "bookmark" ? "북마크"
  : `${record.type === "flashcard" ? "카드" : "문제"} ${record.quizResult === "correct" ? "맞음" : record.quizResult === "unsure" ? "헷갈림" : "틀림"}`;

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
  const [memoError, setMemoError] = useState("");
  const [memoOpen, setMemoOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [activeBlockId, setActiveBlockId] = useState("");
  const { toast } = useFeedback();
  const listRef = useRef<HTMLDivElement>(null);
  const jumpTo = useRef<StudyRecord>(undefined);
  const lastRemoved = useRef<StudyRecord>(undefined);
  const panelDrag = useDragDismiss("right", () => setPanelOpen(false));
  useFlip(listRef);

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
    style.textContent = "::highlight(hjs-yellow){background:#efdc8c99}::highlight(hjs-blue){background:#a3bfe099}::highlight(hjs-red){background:#e3a39d99}::highlight(hjs-green){background:#a5cfae99}::highlight(hjs-purple){background:#cbb5e299}";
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
    if (blockId) setTimeout(() => rootRef.current?.querySelector(anchorOf(blockId))?.scrollIntoView({ behavior: scrollBehavior(), block: "center" }), 120);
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

  // The page changes first and the browser database follows; a failed save puts the old records back.
  const save = async (record: StudyRecord) => {
    // Same order as the database, so the list doesn't shuffle when it reloads.
    setRecords(current => [...current.filter(item => item.id !== record.id), record].sort((a, b) => a.id < b.id ? -1 : 1));
    try { await saveStudyRecord(record); await reload(); return true; }
    catch { setRecords(records); toast({ message: "학습 기록을 저장하지 못했습니다.", tone: "error" }); return false; }
  };
  const saveNew = async (record: Omit<StudyRecord, "id" | "documentPath" | "createdAt" | "updatedAt">) => {
    const now = new Date().toISOString();
    return save({ ...record, id: crypto.randomUUID(), documentPath, createdAt: now, updatedAt: now });
  };

  const addHighlight = async (color: StudyColor) => {
    if (!selection?.text) return;
    window.getSelection()?.removeAllRanges(); setSelection(undefined);
    await saveNew({ blockId: selection.blockId, type: "highlight", selectedText: selection.text, startOffset: selection.startOffset, endOffset: selection.endOffset, color });
  };

  const openMemoDialog = () => {
    if (!selection?.text) return;
    setMemoSelection(selection);
    setMemoText(""); setMemoError(""); setMemoOpen(true);
    setSelection(undefined);
    window.getSelection()?.removeAllRanges();
  };

  const saveMemo = async () => {
    const memo = memoText.trim();
    if (!memo) { setMemoError("메모 내용을 입력해 주세요."); return; }
    if (!memoSelection) return;
    setMemoOpen(false);
    if (await saveNew({ blockId: memoSelection.blockId, type: "memo", selectedText: memoSelection.text, startOffset: memoSelection.startOffset, endOffset: memoSelection.endOffset, memo })) toast({ message: "메모를 저장했습니다.", action: { label: "기록 보기", run: () => setPanelOpen(true) } });
    else setMemoOpen(true);
  };

  const addBookmark = async () => {
    if (!activeBlockId) return;
    if (records.some(record => record.type === "bookmark" && record.blockId === activeBlockId)) { toast({ message: "이미 북마크한 문단입니다." }); return; }
    const block = rootRef.current?.querySelector(`[data-block-id="${CSS.escape(activeBlockId)}"]`);
    if (await saveNew({ blockId: activeBlockId, type: "bookmark", selectedText: block?.textContent?.trim().slice(0, 120) })) toast({ message: "문단을 북마크했습니다.", action: { label: "기록 보기", run: () => setPanelOpen(true) } });
  };

  const setQuizResult = async (quizId: string, result: QuizResult, quizChoice?: string) => {
    const id = `quiz:${documentPath}:${quizId}`;
    const previous = records.find(record => record.id === id);
    const now = new Date().toISOString();
    await save({ id, documentPath, blockId: quizId, type: "quiz", quizResult: result, ...(quizChoice || previous?.quizChoice ? { quizChoice: quizChoice ?? previous?.quizChoice } : {}), createdAt: previous?.createdAt ?? now, updatedAt: now });
  };

  const setCardResult = async (cardId: string, result: QuizResult) => {
    const id = `flashcard:${documentPath}:${cardId}`;
    const previous = records.find(record => record.id === id);
    const now = new Date().toISOString();
    await save({ id, documentPath, blockId: cardId, type: "flashcard", quizResult: result, createdAt: previous?.createdAt ?? now, updatedAt: now });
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

  const remove = async (record: StudyRecord) => {
    await fadeOut(listRef.current?.querySelector(`[data-flip="${CSS.escape(record.id)}"]`));
    setRecords(current => current.filter(item => item.id !== record.id));
    const changed = () => { if (record.type === "bookmark") window.dispatchEvent(new Event("hjs-bookmark-change")); };
    try { await removeStudyRecord(record.id); }
    catch { setRecords(records); toast({ message: "학습 기록을 삭제하지 못했습니다.", tone: "error" }); return; }
    changed();
    lastRemoved.current = record;
    toast({ message: `${recordLabel(record)} 기록을 삭제했습니다.`, action: { label: "되돌리기", run: () => undoRemove(record) } });
  };
  // Records are listed by id, so an undone one lands back where it was.
  const undoRemove = (record: StudyRecord) => {
    lastRemoved.current = undefined;
    void save(record).then(() => { if (record.type === "bookmark") window.dispatchEvent(new Event("hjs-bookmark-change")); });
  };
  // Scrolls once the panel has closed and released the page.
  const jump = (event: Event) => {
    const record = jumpTo.current;
    jumpTo.current = undefined;
    if (!record) return;
    event.preventDefault();
    setTimeout(() => rootRef.current?.querySelector(anchorOf(record.blockId))?.scrollIntoView({ behavior: scrollBehavior(), block: "center" }), 0);
  };

  return <>
    <div ref={rootRef} className="study-workspace" onMouseUp={captureSelection} onTouchEnd={() => setTimeout(captureSelection, 0)} onClick={handleClick} onInput={handleInput} onKeyDown={handleKeyDown}>
      <div data-study-content>{children}</div>
    </div>
    <div className="study-floating-actions">
      <button type="button" className="icon-button" disabled={!activeBlockId} onClick={() => void addBookmark()} aria-label="마지막으로 누른 문단 북마크" data-tooltip="마지막으로 누른 문단 북마크"><Bookmark /></button>
      <button type="button" className="expand-button" aria-label={`학습 도구, 기록 ${records.length}개`} onClick={() => setPanelOpen(true)}><BookOpenText /><span>학습 도구</span>{records.length > 0 && <b><RollingNumber value={records.length} /></b>}</button>
    </div>
    {selection && <div className="selection-toolbar" style={{ "--x": `${selection.x}px`, "--y": `${selection.y}px` } as React.CSSProperties} role="toolbar" aria-label="선택 영역 학습 도구">
      <div>{colors.map(color => <button type="button" key={color} className={`selection-color ${color}`} aria-label={`${colorNames[color]} 형광펜`} data-tooltip={`${colorNames[color]} 형광펜`} onClick={() => void addHighlight(color)} />)}</div>
      <div><button type="button" aria-label="메모 추가" data-tooltip="메모 추가" onClick={openMemoDialog}><MessageSquareText /></button><button type="button" aria-label="선택 메뉴 닫기" data-tooltip="닫기" onClick={() => setSelection(undefined)}><X /></button></div>
    </div>}

    <Dialog.Root open={memoOpen} onOpenChange={setMemoOpen}><Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="admin-dialog memo-dialog" onKeyDown={event => { if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) { event.preventDefault(); void saveMemo(); } }}>
        <Dialog.Title>메모 남기기</Dialog.Title>
        <Dialog.Description>선택한 문장에 생각, 질문 또는 암기할 내용을 기록하세요.</Dialog.Description>
        <blockquote>{memoSelection?.text}</blockquote>
        <form className="form" noValidate onSubmit={event => { event.preventDefault(); void saveMemo(); }}>
          <Field label="메모 내용" error={memoError} help={`${memoText.length} / 500자 · Ctrl(⌘) + Enter로도 저장합니다.`}>{control => <textarea {...control} autoFocus maxLength={500} value={memoText} onChange={event => { setMemoText(event.target.value); setMemoError(""); }} placeholder="예: 시험 전에 상태 변화 방향을 다시 확인하기" />}</Field>
          <button type="submit" className="button primary">메모 저장</button>
        </form>
        <Dialog.Close asChild><button type="button" className="icon-button admin-dialog-close" aria-label="메모 작성 창 닫기" data-tooltip="닫기"><X /></button></Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal></Dialog.Root>

    <Dialog.Root open={panelOpen} onOpenChange={setPanelOpen}><Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="study-panel" onCloseAutoFocus={jump}
        onInteractOutside={event => { if ((event.target as Element).closest(".toasts")) event.preventDefault(); }}
        onKeyDown={event => { if (event.key === "z" && (event.ctrlKey || event.metaKey) && lastRemoved.current) { event.preventDefault(); undoRemove(lastRemoved.current); } }}>
        <header {...panelDrag}><div><Dialog.Title>학습 도구</Dialog.Title><Dialog.Description>이 브라우저에 자동 저장됩니다. 지운 기록은 Ctrl(⌘) + Z로 되돌립니다.</Dialog.Description></div><Dialog.Close asChild><button type="button" className="icon-button" aria-label="학습 패널 닫기" data-tooltip="닫기"><X /></button></Dialog.Close></header>
        <div className="study-panel-content" ref={listRef}>
          {records.length === 0 ? <p className="study-empty"><Highlighter />문장을 드래그해 형광펜이나 메모를 남기고, 문단을 선택해 북마크하세요.</p> : records.map(record => <article key={record.id} data-flip={record.id} className={`study-record ${record.type}`}>
            <button type="button" className="study-record-main" onClick={() => { jumpTo.current = record; setPanelOpen(false); }}><span>{recordLabel(record)}</span>{record.selectedText && <q>{record.selectedText}</q>}{record.memo && <p>{record.memo}</p>}</button>
            <button type="button" className="icon-button study-record-delete" onClick={() => void remove(record)} aria-label={`${recordLabel(record)} 기록 삭제`} data-tooltip="기록 삭제"><Trash2 /></button>
          </article>)}
        </div>
      </Dialog.Content>
    </Dialog.Portal></Dialog.Root>
  </>;
}
