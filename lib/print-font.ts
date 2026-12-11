import { Noto_Serif_KR } from "next/font/google";

// Body font for lecture PDFs only; not preloaded, so screens never download it.
export const printSerif = Noto_Serif_KR({ weight: ["400", "700"], preload: false, display: "swap", variable: "--font-print-serif" });
