import { notFound, redirect } from "next/navigation";
import { getDocument } from "@/lib/content";
import { getSubjects } from "@/lib/lectures";
import { findSubject } from "@/lib/subjects";
import { DocumentPage } from "@/components/lecture/DocumentPage";

interface Props { params: Promise<{ slug: string[] }> }
// Rendered on first visit and then served from the cache; proxy.ts checks the password (or admin session) on every request.
export const generateStaticParams = async () => [];
export async function generateMetadata({ params }: Props) {
  const doc = await getDocument("practice", (await params).slug);
  if (!doc) return {};
  return { title: doc.title, description: doc.description, robots: { index: false } };
}
// Each exam is locked by its own password, checked in proxy.ts so the page body and its TOC are never sent without it.
export default async function PracticeDocument({ params }: Props) {
  const { slug } = await params;
  // A subject's exams are listed on its subject page.
  const subject = slug.length === 3 ? findSubject(await getSubjects(), slug) : undefined;
  if (subject) redirect(`${subject.path}#practice`);
  const doc = await getDocument("practice", slug);
  if (!doc) notFound();
  // A 문제 set is served under /problems.
  if (doc.path !== `/practice/${slug.join("/")}`) redirect(doc.path);
  return <DocumentPage document={doc} />;
}
