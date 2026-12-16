import { Footer } from "@/components/layout/Footer";
import { getCollectionWithBodies, withoutBody } from "@/lib/content";
import { PracticeList } from "@/components/lecture/PracticeList";
import { questionCount } from "@/lib/document-stats";
import { isProblemsPath } from "@/lib/access-paths";
export const metadata = { title: "문제", description: "족보 외의 연습 문제와 모의고사입니다." };
export default async function ProblemsPage() {
  const exams = (await getCollectionWithBodies("practice")).filter(document => isProblemsPath(document.path)).map(document => ({ ...withoutBody(document), questionCount: questionCount(document.content, document.format) }));
  return <div className="index-page practice-index"><PracticeList exams={exams} label="문제" intro="족보 외에 직접 풀어 보는 연습 문제와 모의고사. 비밀번호로 열고 이 기기에서 이어서 학습하세요." /><Footer /></div>;
}
