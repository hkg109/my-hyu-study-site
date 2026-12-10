import { notFound, redirect } from "next/navigation";
import { getDocument } from "@/lib/content";
import { documentLockFor, hasPracticeCookie, isAdminViewer } from "@/lib/server/auth";
import { DocumentPage } from "@/components/lecture/DocumentPage";

interface Props { params: Promise<{ slug: string[] }> }
export async function generateMetadata({ params }: Props) {
  const doc = await getDocument("lectures", (await params).slug);
  return doc ? { title: doc.title, description: doc.description, robots: { index: false } } : {};
}
// A locked lecture, rendered per request after its password check, like an exam.
export default async function LockedLecture({ params }: Props) {
  const { slug } = await params;
  const doc = await getDocument("lectures", slug);
  if (!doc) notFound();
  if (!doc.locked) redirect(doc.path);
  if (await isAdminViewer()) return <DocumentPage document={doc} />;
  const lock = await documentLockFor("lectures", slug);
  if (!lock.ok || !(await hasPracticeCookie(lock.credential))) redirect(`/unlock?next=${encodeURIComponent(doc.path)}`);
  return <DocumentPage document={doc} />;
}
