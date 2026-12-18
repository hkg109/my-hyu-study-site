import { notFound, redirect } from "next/navigation";
import { getDocument } from "@/lib/content";
import { DocumentPage } from "@/components/lecture/DocumentPage";

interface Props { params: Promise<{ slug: string[] }> }
// Rendered on first visit and then served from the cache; proxy.ts checks the password (or admin session) on every request.
export const generateStaticParams = async () => [];
export async function generateMetadata({ params }: Props) {
  const doc = await getDocument("lectures", (await params).slug);
  return doc ? { title: doc.title, description: doc.description, robots: { index: false } } : {};
}
// A locked lecture; proxy.ts checks its password before the cached page is served, like an exam.
export default async function LockedLecture({ params }: Props) {
  const { slug } = await params;
  const doc = await getDocument("lectures", slug);
  if (!doc) notFound();
  if (!doc.locked) redirect(doc.path);
  return <DocumentPage document={doc} />;
}
