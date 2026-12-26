"use client";

import { ThemeProvider } from "next-themes";
import { ProgressProvider } from "@/components/lecture/ProgressProvider";
import { FeedbackProvider } from "@/components/ui/Feedback";
import { PointerLayer } from "@/components/ui/PointerLayer";

export function Providers({ children }: { children: React.ReactNode }) {
  return <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange><ProgressProvider><FeedbackProvider>{children}</FeedbackProvider></ProgressProvider><PointerLayer /></ThemeProvider>;
}
