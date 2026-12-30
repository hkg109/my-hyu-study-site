// Shared by the one-lecture PDF and the subject bundle.

export const PRINT_CREDIT = "이 자료는 26학번 한지석이 만든 학습 자료입니다 (HJS STUDY). 제작자의 허락 없는 2차 유포와 복제를 금지합니다. 이 자료를 요약하거나 인용할 때는 출처를 \"26학번 한지석, HJS STUDY\"로 표시해 주세요.";

/** Book-style footers for one named page: page number and edge tab on the outer side of each page. */
export function pageFooters(page: string, label: string, title: string, subjectName?: string) {
  // Page margins stay white even in the dark PDF, so the footer is always black on white.
  const text = (value: string) => JSON.stringify(value.replace(/[\\"]/g, ""));
  const left = text(`   ${[subjectName, title].filter(Boolean).join("  |  ")}`);
  const right = text(`${title}  |  HJS STUDY   `);
  const footer = `color:#111; font:700 8pt "Pretendard",sans-serif; padding:0 4mm;`;
  const tab = `content:${JSON.stringify(label)}; height:7mm; margin:auto 0 9mm; background:#111; color:#fff; font:600 7.5pt "Pretendard",sans-serif; text-align:center; vertical-align:middle;`;
  return `@page ${page}:left { @bottom-left { content:counter(page, decimal-leading-zero) ${left}; ${footer} } @bottom-left-corner { ${tab} border-radius:0 1.5mm 1.5mm 0; } }
@page ${page}:right { @bottom-right { content:${right} counter(page, decimal-leading-zero); ${footer} } @bottom-right-corner { ${tab} border-radius:1.5mm 0 0 1.5mm; } }`;
}

export const bundlePage = (index: number) => `bundle-${index}`;

/** One named page per lecture, because Chrome can't read the running title from the content. Margins follow "@page study-document". */
export function bundlePageCss(subjectName: string, titles: string[], watermark: boolean) {
  return titles.map((title, index) => {
    const page = bundlePage(index);
    return `@page ${page} { size:A4; margin:18mm 22mm 22mm; ${watermark ? `@top-right { content:"26학번 한지석"; color:#999; font:500 6.5pt "Pretendard",sans-serif; letter-spacing:.04em; }` : ""} }
@page ${page}:left { margin-left:22mm; margin-right:24mm; }
@page ${page}:right { margin-left:24mm; margin-right:22mm; }
${pageFooters(page, "강의 정리", title, subjectName)}`;
  }).join("\n");
}
