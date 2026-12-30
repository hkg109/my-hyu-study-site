import { Noto_Serif_KR } from "next/font/google";

// Body font for lecture PDFs only; not preloaded, so screens never download it.
export const printSerif = Noto_Serif_KR({ weight: ["400", "700"], preload: false, display: "swap", variable: "--font-print-serif" });

/** Waits for the serif body font so the first PDF doesn't fall back to a system font. */
export function loadPrintFonts(): Promise<unknown> {
  const family = printSerif.style.fontFamily.split(",")[0];
  return Promise.all([document.fonts.load(`400 10pt ${family}`, "가A"), document.fonts.load(`700 10pt ${family}`, "가A")]).catch(() => undefined);
}
