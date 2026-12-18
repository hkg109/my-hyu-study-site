import { notFound, redirect } from "next/navigation";
import { getDocument } from "@/lib/content";
import { DocumentPage } from "@/components/lecture/DocumentPage";

interface Props { params: Promise<{ slug: string[] }> }
// Rendered on first visit and then served from the cache; proxy.ts checks the password (or admin session) on every request.
export const generateStaticParams = async () => [];
export async function generateMetadata({ params }: Props) {
  const doc = await getDocument("practice", (await params).slug);
  if (!doc) return {};
  return { title: doc.title, description: doc.description, robots: { index: false } };
}
// Same lock as a 족보 page; only exams marked as 문제 are served here.
export default async function ProblemDocument({ params }: Props) {
  const { slug } = await params;
  const doc = await getDocument("practice", slug);
  if (!doc) notFound();
  if (doc.path !== `/problems/${slug.join("/")}`) redirect(doc.path);
  return <DocumentPage document={doc} />;
}
