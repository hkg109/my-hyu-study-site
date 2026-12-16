import { notFound, redirect } from "next/navigation";
import { getDocument } from "@/lib/content";
import { getSubjects } from "@/lib/lectures";
import { findSubject } from "@/lib/subjects";
import { documentLockFor, hasPracticeCookie, isAdminViewer } from "@/lib/server/auth";
import { DocumentPage } from "@/components/lecture/DocumentPage";

interface Props { params: Promise<{ slug: string[] }> }
export async function generateMetadata({ params }: Props) {
  const doc = await getDocument("practice", (await params).slug);
  if (!doc) return {};
  return { title: doc.title, description: doc.description, robots: { index: false } };
}
// Each exam is locked by its own password, checked here so the page body and its TOC are never rendered without it.
export default async function PracticeDocument({ params }: Props) {
  const { slug } = await params;
  // A subject's exams are listed on its subject page.
  const subject = slug.length === 3 ? findSubject(await getSubjects(), slug) : undefined;
  if (subject) redirect(`${subject.path}#practice`);
  const doc = await getDocument("practice", slug);
  if (!doc) notFound();
  // A 문제 set is served under /problems.
  if (doc.path !== `/practice/${slug.join("/")}`) redirect(doc.path);
  // A signed-in admin can open (and edit) any exam, even one whose password isn't configured.
  if (await isAdminViewer()) return <DocumentPage document={doc} />;
  const lock = await documentLockFor("practice", slug, doc.path);
  if (!lock.ok || !(await hasPracticeCookie(lock.credential))) redirect(`/unlock?next=${encodeURIComponent(doc.path)}`);
  return <DocumentPage document={doc} />;
}
