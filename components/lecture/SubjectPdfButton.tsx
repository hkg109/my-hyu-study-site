"use client";

import { FileDown, LockKeyhole } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAdmin } from "@/components/admin/AdminContext";
import { Banner } from "@/components/ui/Banner";
import { Field } from "@/components/ui/Field";
import { Popover } from "@/components/ui/Popover";
import { lockedViewPath } from "@/lib/access-paths";
import { bundlePage, bundlePageCss, PRINT_CREDIT } from "@/lib/print-document";
import { loadPrintFonts } from "@/lib/print-font";
import type { LectureMeta } from "@/types/content";
import { PrintCover } from "./PrintCover";

type Theme = "light" | "dark";
interface Chapter { lecture: LectureMeta; html: string }

const chapterId = (index: number) => `pdf-${index}`;

/** The lecture's own (cached) page holds its rendered text. Returns undefined when it still needs its password. */
async function loadLecture(lecture: LectureMeta, index: number): Promise<string | undefined> {
  const response = await fetch(lecture.locked ? lockedViewPath(lecture.path) : lecture.path);
  if (new URL(response.url).pathname === "/unlock") return undefined;
  const page = new DOMParser().parseFromString(await response.text(), "text/html");
  const prose = page.querySelector(".printable-document .study-workspace .prose");
  if (!response.ok || !prose) throw new Error(`${lecture.title} 강의를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.`);
  // Lectures share heading ids ("정리", "확인-문제"), so each gets its own prefix.
  for (const element of prose.querySelectorAll("[id]")) element.id = `${chapterId(index)}-${element.id}`;
  for (const link of prose.querySelectorAll('a[href^="#"]')) link.setAttribute("href", `#${chapterId(index)}-${link.getAttribute("href")!.slice(1)}`);
  for (const details of prose.querySelectorAll("details")) details.open = true;
  return prose.innerHTML;
}

/** Prints the chosen lectures of a subject as one PDF: cover, contents, then each lecture on a new page. */
export function SubjectPdfButton({ subjectName, lectures }: { subjectName: string; lectures: LectureMeta[] }) {
  const { resolvedTheme } = useTheme();
  const clean = useAdmin().isAdmin;
  const [excluded, setExcluded] = useState<string[]>([]);
  const [chosenTheme, setTheme] = useState<Theme>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [chapters, setChapters] = useState<Chapter[]>();
  const root = useRef<HTMLDivElement>(null);
  const theme = chosenTheme ?? (resolvedTheme === "dark" ? "dark" : "light");
  const chosen = lectures.filter(lecture => !excluded.includes(lecture.path));

  const prepare = async () => {
    setLoading(true); setError(undefined);
    try {
      const pages = await Promise.all(chosen.map(loadLecture));
      const locked = chosen.filter((_, index) => pages[index] === undefined);
      if (locked.length) {
        setExcluded(paths => [...paths, ...locked.map(lecture => lecture.path)]);
        setError(`비밀번호가 필요한 강의를 선택에서 뺐습니다: ${locked.map(lecture => lecture.title).join(", ")}. 넣으려면 그 강의를 먼저 열어 비밀번호를 입력해 주세요.`);
        setLoading(false);
        return;
      }
      setChapters(chosen.map((lecture, index) => ({ lecture, html: pages[index]! })));
    } catch (failure) {
      setError(failure instanceof Error && !(failure instanceof TypeError) ? failure.message : "강의를 불러오지 못했습니다. 연결을 확인해 주세요.");
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!chapters) return;
    let cancelled = false;
    const html = document.documentElement;
    const classes = ["printing-document", "printing-subject", `print-theme-${theme}`, ...(clean ? ["print-no-watermark"] : [])];
    const style = document.createElement("style");
    style.textContent = bundlePageCss(subjectName, ["차례", ...chapters.map(chapter => chapter.lecture.title)], !clean);
    const title = document.title;
    const done = () => { setChapters(undefined); setLoading(false); };
    // A picture that hasn't arrived yet would print as an empty box.
    const pictures = [...root.current!.querySelectorAll("img")].map(image => image.decode());
    void Promise.all([Promise.allSettled(pictures), loadPrintFonts()]).then(([results]) => {
      if (cancelled) return;
      const missing = results.filter(result => result.status === "rejected").length;
      if (missing) setError(`그림 ${missing}개를 불러오지 못해 PDF에서 비어 있을 수 있습니다.`);
      document.head.append(style);
      html.classList.add(...classes);
      document.title = `${subjectName.replace(/[\\/:*?"<>|]/g, "-")} 강의 노트 합본 - HJS STUDY`;
      window.addEventListener("afterprint", done, { once: true });
      requestAnimationFrame(() => requestAnimationFrame(() => { if (!cancelled) window.print(); }));
    });
    return () => {
      cancelled = true;
      window.removeEventListener("afterprint", done);
      if (style.isConnected) document.title = title;
      style.remove();
      html.classList.remove(...classes);
    };
    // The options can't change while a PDF is being prepared: the form is disabled.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapters]);

  return <div className="document-print-controls"><Popover trigger={<><FileDown />PDF로 묶기</>} triggerClassName="button" className="form subject-pdf-form">
    <fieldset disabled={loading}>
      <legend>넣을 강의</legend>
      <label className="subject-pdf-all"><input type="checkbox" checked={!excluded.length} onChange={event => setExcluded(event.target.checked ? [] : lectures.map(lecture => lecture.path))} />전체 선택</label>
      <div className="subject-pdf-list">{lectures.map(lecture => <label key={lecture.path}>
        <input type="checkbox" checked={!excluded.includes(lecture.path)} onChange={() => setExcluded(paths => paths.includes(lecture.path) ? paths.filter(path => path !== lecture.path) : [...paths, lecture.path])} />
        <span>{lecture.title}</span>{lecture.locked && <LockKeyhole aria-label="비밀번호 필요" />}
      </label>)}</div>
    </fieldset>
    <Field label="PDF 테마">{control => <select {...control} disabled={loading} value={theme} onChange={event => setTheme(event.target.value as Theme)}>
      <option value="light">기본 PDF</option>
      <option value="dark">다크 PDF</option>
    </select>}</Field>
    {error && <Banner tone="warning">{error}</Banner>}
    <button type="button" className="document-print-button" disabled={loading || !chosen.length} onClick={() => void prepare()}>{loading ? "강의 모으는 중…" : chosen.length ? `강의 ${chosen.length}개 PDF로 저장` : "강의를 골라 주세요"}</button>
  </Popover>
    {chapters && createPortal(<div className="subject-print" ref={root} aria-hidden="true">
      <article className="printable-document">
        <PrintCover document={chapters[0].lecture} lectures={chapters.map(chapter => chapter.lecture)} bundle />
        <nav className="subject-print-toc" style={{ page: bundlePage(0) }}><h1>차례</h1><ol>{chapters.map(({ lecture }, index) => <li key={lecture.path}><a href={`#${chapterId(index)}`}><i>{String(lecture.order).padStart(2, "0")}</i>{lecture.title}</a></li>)}</ol></nav>
        {chapters.map(({ lecture, html }, index) => <section key={lecture.path} id={chapterId(index)} style={{ page: bundlePage(index + 1) }}>
          <header className="lecture-header"><div className="eyebrow">{String(lecture.order).padStart(2, "0")} / {String(lectures.length).padStart(2, "0")}</div><h1>{lecture.title}</h1></header>
          <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />
        </section>)}
        <div className="document-print-watermark">26학번 한지석</div>
      </article>
      <p className="print-ai-credit">{PRINT_CREDIT}</p>
    </div>, document.body)}
  </div>;
}
