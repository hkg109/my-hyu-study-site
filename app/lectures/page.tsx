import type { Metadata } from "next";
import { getSubjects } from "@/lib/lectures";
import { SubjectGrid } from "@/components/lecture/SubjectGrid";
import { Footer } from "@/components/layout/Footer";

export const metadata: Metadata = { title: "강의 정리", description: "학년, 학기, 과목별로 정리한 강의 노트를 살펴보세요." };
export default async function LecturesPage() {
  const subjects = (await getSubjects()).filter(subject => subject.lectures.length);
  const count = subjects.reduce((sum, subject) => sum + subject.lectures.length, 0);
  return <div className="index-page"><header className="page-title"><h1>강의 정리</h1><p>과목을 열면 강의 노트가 순서대로 나옵니다.</p><span className="meta">{subjects.length}개 과목 · {count}개 강의</span></header>{subjects.length ? <SubjectGrid subjects={subjects} /> : <div className="empty-state">아직 올린 강의가 없습니다.</div>}<Footer /></div>;
}
