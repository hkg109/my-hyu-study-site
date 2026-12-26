"use client";

import { Bold, CircleHelp, Download, Edit3, Highlighter, RotateCcw, Save, X } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { expandSlashShortcut } from "@/lib/admin-markdown";
import { remarkDocumentHeadings, remarkStudySyntax } from "@/lib/markdown";
import { loadNoteDraft, NOTE_FILE_STATUS_EVENT, NOTE_UPDATE_EVENT, removeNoteDraft, saveNoteDraft, type NoteFileStatus } from "@/lib/note-draft";
import { Banner } from "@/components/ui/Banner";
import { useFeedback } from "@/components/ui/Feedback";
import { Popover } from "@/components/ui/Popover";
import { TabUnderline } from "@/components/ui/TabUnderline";
import { useAdmin } from "./AdminContext";

const previewPlugins = [remarkGfm, remarkStudySyntax, remarkDocumentHeadings];
const previewComponents = {
  table: ({ children }: { children?: React.ReactNode }) => <div className="table-scroll"><table>{children}</table></div>,
  details: ({ children, className }: { children?: React.ReactNode; className?: string }) => <details className={className} open>{children}</details>,
};

// source: the markdown, when the page carries it (dev server). A deployed page doesn't send it to every
// visitor, so the editor fetches it from the admin API the first time an admin opens it.
export function MarkdownEditor({ path, filename, source: initialSource, children }: { path: string; filename: string; source?: string; children: React.ReactNode }) {
  const { isAdmin } = useAdmin();
  const { toast, confirm } = useFeedback();
  const [editing, setEditing] = useState(false);
  const [source, setSource] = useState(initialSource);
  const [value, setValue] = useState(initialSource ?? "");
  const [loaded, setLoaded] = useState(false);
  const [fileStatus, setFileStatus] = useState<NoteFileStatus | "idle">("idle");
  const [view, setView] = useState<"edit" | "split" | "preview">("split");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Re-parsing the whole note on every keystroke made typing lag: the textarea updates first, the preview catches up.
  const previewValue = useDeferredValue(value);
  const preview = useMemo(() => <ReactMarkdown remarkPlugins={previewPlugins} components={previewComponents}>{previewValue}</ReactMarkdown>, [previewValue]);
  useEffect(() => {
    document.documentElement.classList.toggle("note-editor-open", isAdmin && editing);
    return () => document.documentElement.classList.remove("note-editor-open");
  }, [isAdmin, editing]);

  const fetchSource = async () => {
    if (source !== undefined) return source;
    const response = await fetch(`/api/admin/notes${path.replace(/^\/(lectures|practice|problems)/, "")}?kind=${path.startsWith("/lectures/") ? "lectures" : "practice"}`, { cache: "no-store" });
    const result = await response.json().catch(() => ({})) as { content?: string; error?: string };
    if (!response.ok || typeof result.content !== "string") throw new Error(result.error ?? "원본을 불러오지 못했습니다.");
    setSource(result.content);
    return result.content;
  };

  useEffect(() => {
    const syncDraft = (event: Event) => {
      const detail = (event as CustomEvent<{ path: string; value: string }>).detail;
      if (detail.path === path) { setValue(detail.value); setLoaded(true); }
    };
    window.addEventListener(NOTE_UPDATE_EVENT, syncDraft);
    const syncFileStatus = (event: Event) => {
      const detail = (event as CustomEvent<{ path: string; status: NoteFileStatus }>).detail;
      if (detail.path === path) setFileStatus(detail.status);
    };
    window.addEventListener(NOTE_FILE_STATUS_EVENT, syncFileStatus);
    return () => {
      window.removeEventListener(NOTE_UPDATE_EVENT, syncDraft);
      window.removeEventListener(NOTE_FILE_STATUS_EVENT, syncFileStatus);
    };
  }, [path]);

  const beginEditing = async () => {
    if (!loaded) {
      try { setValue(loadNoteDraft(path, await fetchSource())); setLoaded(true); }
      catch (error) { setFileStatus("error"); toast({ message: error instanceof Error ? error.message : "원본을 불러오지 못했습니다.", tone: "error" }); return; }
    }
    setEditing(true);
  };

  // A note created from a template opens with ?edit=1 so the admin lands straight in the editor.
  useEffect(() => {
    if (!isAdmin || editing) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("edit") !== "1") return;
    const frame = requestAnimationFrame(() => {
      url.searchParams.delete("edit");
      window.history.replaceState(window.history.state, "", url);
      void beginEditing();
    });
    return () => cancelAnimationFrame(frame);
    // beginEditing reads the latest state; re-running on its identity would reopen the editor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, editing]);

  const update = (next: string) => { setValue(next); saveNoteDraft(path, next); };
  const insert = (before: string, after = "", placeholder = "내용") => {
    const input = inputRef.current;
    if (!input) return;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const selected = value.slice(start, end) || placeholder;
    update(value.slice(0, start) + before + selected + after + value.slice(end));
    requestAnimationFrame(() => { input.focus(); input.setSelectionRange(start + before.length, start + before.length + selected.length); });
  };

  const onChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    const expanded = expandSlashShortcut(event.target.value, event.target.selectionStart);
    if (expanded) {
      update(expanded.value);
      requestAnimationFrame(() => event.target.setSelectionRange(expanded.caret, expanded.caret));
      return;
    }
    update(event.target.value);
  };

  const restore = async () => {
    if (!(await confirm({ title: "원본으로 되돌릴까요?", description: "편집기를 연 뒤 고친 내용이 모두 사라집니다.", confirmLabel: "원본으로 되돌리기", danger: true }))) return;
    setValue(source ?? ""); removeNoteDraft(path, source ?? "");
  };

  const download = () => {
    const blob = new Blob([value], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = filename; anchor.click(); URL.revokeObjectURL(url);
  };

  if (!isAdmin || !editing) return <div className={isAdmin ? "admin-editable-note" : undefined} onClick={isAdmin ? () => void beginEditing() : undefined}>
    {isAdmin && <button className="admin-edit-hint" onClick={() => void beginEditing()}><Edit3 />본문 눌러서 수정</button>}
    <div className="prose">{children}</div>
  </div>;

  return <section className={`markdown-editor editor-view-${view}`} aria-label="문서 편집기">
    <div className="editor-toolbar"><div><span className="admin-live-dot" />관리자 편집 중 <span className={`editor-saved ${fileStatus === "error" ? "error" : ""}`}><Save />{fileStatus === "saving" ? "MD 파일 저장 중…" : fileStatus === "saved" ? "MD 파일 저장됨" : fileStatus === "error" ? "MD 파일 저장 실패" : "MD 파일 자동 저장"}</span></div><div className="editor-toolbar-actions">
      <div className="editor-view-tabs" role="tablist" aria-label="편집 화면">{([ ["edit", "편집"], ["split", "나란히"], ["preview", "미리보기"] ] as const).map(([mode, label]) => <button type="button" role="tab" aria-selected={view === mode} key={mode} onClick={() => setView(mode)}>{label}</button>)}<TabUnderline active={view} /></div>
      <button onClick={download}><Download />MD 받기</button>
      <button onClick={() => void restore()}><RotateCcw />원본 복원</button>
      <button onClick={() => setEditing(false)} aria-label="편집기 닫기"><X />닫기</button>
    </div></div>
    {fileStatus === "error" && <Banner tone="warning">저장하지 못했습니다. 고친 내용은 이 브라우저에 남아 있고, 다시 입력하면 저장을 다시 시도합니다.</Banner>}
    <div className="editor-format-toolbar" role="toolbar" aria-label="마크다운 서식"><button type="button" aria-label="굵은 글씨" data-tooltip="굵은 글씨" onClick={() => insert("**", "**")}><Bold /></button><button type="button" onClick={() => insert("==", "==")}><Highlighter />형광펜</button><button type="button" onClick={() => insert("{{", "}}", "정답")}>빈칸</button><button type="button" onClick={() => insert("\n> [!NOTE]\n> ", "\n", "안내 내용")}>안내 상자</button><button type="button" onClick={() => insert("\n> [!QUIZ]\n> ", "\n\n> [!ANSWER]\n> 정답과 해설\n", "질문")}>확인 문제</button><button type="button" onClick={() => insert("\n> [!FLASHCARD]\n> Q: ", "\n> A: 정답\n", "질문")}>플래시카드</button><Popover trigger={<><CircleHelp />문법 도움말</>} className="editor-syntax-help"><p>본문에서 / 를 입력해도 됩니다.</p><code>==중요 내용==</code><code>==red:주의 내용==</code><code>{"{{빈칸 정답}}"}</code><code>&gt; [!DEFINITION]</code><code>&gt; [!EXAM]</code><code>&gt; [!CAUTION]</code><code>&gt; [!EXAMPLE]</code><code>&gt; [!ADVANCED]</code><code>&gt; [!QUIZ] + [!ANSWER]</code><code>&gt; [!FLASHCARD] + Q: + A:</code></Popover></div>
    <div className="editor-grid">
      <div className="editor-input-pane"><div className="editor-pane-label">MARKDOWN</div><textarea ref={inputRef} value={value} spellCheck={false} onChange={onChange} aria-label="마크다운 노트 내용" /></div>
      <div className="editor-preview-pane"><div className="editor-pane-label">미리보기 · 독자 화면과 같음</div><div className="prose">{view !== "edit" && preview}</div></div>
    </div>
    <footer className="editor-status"><span>줄 {value.split("\n").length} · {value.length.toLocaleString()}자</span><span>변경 내용은 자동 저장됩니다</span></footer>
  </section>;
}
