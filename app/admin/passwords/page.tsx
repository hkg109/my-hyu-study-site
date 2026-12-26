import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { notFound } from "next/navigation";
import { getCatalog } from "@/lib/content";
import { contentFromDb } from "@/lib/content-source";
import { isAdminViewer } from "@/lib/server/auth";
import { PasswordList } from "@/components/admin/PasswordList";

export const metadata = { title: "비밀번호 목록", robots: { index: false } };
// Always per request: without admin settings at build time the session check would otherwise bake in a 404.
export const dynamic = "force-dynamic";

// Admin only: every exam and locked lecture with its password. Rendered per request (it reads the session cookie).
export default async function PasswordsPage() {
  if (!(await isAdminViewer())) notFound();
  if (!contentFromDb()) return <div className="index-page"><h1>비밀번호 목록</h1><p>비밀번호 목록은 DB 모드(CONTENT_SOURCE=db)에서만 볼 수 있습니다.</p></div>;
  const { dbPasswordList } = await import("@/lib/server/content-admin");
  const [{ defaultPassword, rows }, catalog] = await Promise.all([dbPasswordList(), getCatalog()]);
  const names = new Map<string, { label: string; rank: number }>(catalog.grades.flatMap(grade => grade.semesters.flatMap(semester => semester.subjects.map(subject =>
    [`${grade.id}/${semester.id}/${subject.id}`, { label: `${grade.name} · ${semester.name} · ${subject.name}`, rank: grade.order * 1e6 + semester.order * 1e3 + subject.order }] as const))));
  const place = (slug: string[]) => names.get(slug.slice(0, 3).join("/"));
  const list = rows
    .map(row => ({ ...row, subject: place(row.slug)?.label ?? "분류 없음", rank: place(row.slug)?.rank ?? Infinity }))
    .sort((a, b) => a.rank - b.rank || a.kind.localeCompare(b.kind) || a.path.localeCompare(b.path, undefined, { numeric: true }));
  return <div className="index-page password-list-page">
    <nav className="breadcrumb" aria-label="현재 위치"><Link href="/">홈</Link><ChevronRight /><span>관리자</span></nav>
    <h1>비밀번호 목록</h1>
    <p className="access-help">족보와 잠긴 강의의 비밀번호입니다. 관리자에게만 보입니다. 강의는 강의 화면의 ‘비밀번호’에서 잠글 수 있습니다.</p>
    <PasswordList defaultPassword={defaultPassword} rows={list} />
  </div>;
}
