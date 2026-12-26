import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import "pretendard/dist/web/static/pretendard.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/600.css";
import "./globals.css";
import "./redesign.css";
import "./ui.css";
import "./exam-paper.css";
import { Providers } from "@/components/layout/Providers";
import { printSerif } from "@/lib/print-font";
import { AdminProvider } from "@/components/admin/AdminProvider";
import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";
import { AppShell } from "@/components/layout/AppShell";
import { getAllExams, getAllLectures, toNavDocument } from "@/lib/lectures";
import { getCatalog } from "@/lib/content";
import { adminAvailable, isAdminViewer } from "@/lib/server/auth";

export const metadata: Metadata = {
  title: { default: "HJS STUDY", template: "%s | HJS STUDY" },
  description: "제가 공부한 자료들을 정리해놓은 사이트입니당",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f6f2" },
    { media: "(prefers-color-scheme: dark)", color: "#161614" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Local admin edits must be read on every development request. Production content is
  // generated once at build time so Vercel can serve the pages from its static cache.
  const development = process.env.NODE_ENV === "development";
  if (development) await connection();
  const [lectures, exams, catalog] = await Promise.all([
    getAllLectures().then(list => list.map(toNavDocument)),
    getAllExams().then(list => list.map(toNavDocument)),
    getCatalog(),
  ]);
  const shell = <>
    <a href="#main-content" className="skip-link">본문으로 바로가기</a>
    <Header lectures={lectures} exams={exams} catalog={catalog} />
    <AppShell sidebar={<Sidebar lectures={lectures} exams={exams} catalog={catalog} />}>{children}</AppShell>
  </>;
  // The browser only learns whether this visitor is signed in; the admin password is checked by /api/admin/session.
  // The dev server reads the cookie here; a deployment keeps pages static and lets the provider ask after loading.
  return <html lang="ko" className={printSerif.variable} suppressHydrationWarning><body><Providers>
    {adminAvailable() ? <AdminProvider initialAdmin={development ? await isAdminViewer() : undefined}>{shell}</AdminProvider> : shell}
  </Providers></body></html>;
}
