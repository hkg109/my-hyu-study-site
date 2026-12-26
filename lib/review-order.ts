import type { StudyRecord } from "./study-store";

export const REVIEW_ORDER_KEY = "hjs-review-order";
export const REVIEW_SORTS = { priority: "복습이 급한 순", recent: "최근 기록 순", oldest: "오래된 기록 순", custom: "직접 정한 순" } as const;
export type ReviewSort = keyof typeof REVIEW_SORTS;

const priority = (record: StudyRecord) => record.quizResult === "wrong" ? 0 : record.quizResult === "unsure" ? 1 : record.type === "memo" ? 2 : record.type === "highlight" ? 3 : record.type === "bookmark" ? 4 : 5;
const byPriority = (a: StudyRecord, b: StudyRecord) => priority(a) - priority(b) || a.updatedAt.localeCompare(b.updatedAt);

/** Records missing from a custom order (made after it was set) go last, in priority order. */
export function sortRecords(records: StudyRecord[], sort: ReviewSort, custom: string[]) {
  const sorted = [...records].sort(byPriority);
  if (sort === "recent") return sorted.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (sort === "oldest") return sorted.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
  if (sort !== "custom") return sorted;
  const rank = new Map(custom.map((id, index) => [id, index]));
  return sorted.sort((a, b) => (rank.get(a.id) ?? custom.length) - (rank.get(b.id) ?? custom.length));
}

/** Moves one id among the visible ones. Ids hidden by a filter keep their own places. */
export function moveVisible(all: string[], visible: string[], id: string, to: number) {
  const next = visible.filter(item => item !== id);
  next.splice(to, 0, id);
  const shown = new Set(visible);
  let index = 0;
  return all.map(item => shown.has(item) ? next[index++] : item);
}

export function parseOrder(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch { return []; }
}
