import test from "node:test";
import assert from "node:assert/strict";
import { getHeadings, markdownText, parseMarkdown } from "../lib/markdown";
import { visit } from "unist-util-visit";
import { toString } from "mdast-util-to-string";

test("plain Markdown keeps every body heading and ignores fenced headings", () => {
  const source = '# 강의 제목\n\n## 소개\n\n# 함수\n\n## 함수 호출\n\n```cpp\n# 가짜 제목\n```\n\n# 재귀\n\n## 기저 조건';
  assert.deepEqual(getHeadings(source, "md").map(h => [h.text, h.level]), [["강의 제목", 2], ["소개", 3], ["함수", 2], ["함수 호출", 3], ["재귀", 2], ["기저 조건", 3]]);
});

test("study syntax creates stable block ids, callouts and colored highlights", () => {
  const source = "## 핵심 개념\n\n일반 문단과 ==중요 내용==, ==red:주의 내용==입니다.\n\n> [!DEFINITION]\n> 확산은 입자가 퍼지는 현상입니다.\n\n- 첫 항목\n- 둘째 항목";
  const first = parseMarkdown(source, "md");
  const second = parseMarkdown(source, "md");
  const blockIds = (tree: ReturnType<typeof parseMarkdown>) => {
    const ids: string[] = [];
    visit(tree, node => {
      const id = node.data?.hProperties?.["data-block-id"];
      if (typeof id === "string") ids.push(id);
    });
    return ids;
  };
  assert.deepEqual(blockIds(first), blockIds(second));
  assert.equal(new Set(blockIds(first)).size, blockIds(first).length);

  let calloutFound = false;
  const colors: string[] = [];
  visit(first, node => {
    if (node.data?.hProperties?.["data-study-callout"] === "definition") calloutFound = true;
    const color = node.data?.hProperties?.["data-highlight-color"];
    if (typeof color === "string") colors.push(color);
  });
  assert.equal(calloutFound, true);
  assert.deepEqual(colors, ["yellow", "red"]);
  assert.equal(markdownText(source, "md"), "핵심 개념 일반 문단과 중요 내용 , 주의 내용 입니다. 확산은 입자가 퍼지는 현상입니다. 첫 항목 둘째 항목");
});

test("highlights may contain a single equals sign, as in accounting formulas", () => {
  const tree = parseMarkdown("==blue:자산 = 부채 + 자본==이고 ==red:재무회계 = 외부, 관리회계 = 내부.==", "md");
  const highlights: string[] = [];
  visit(tree, node => {
    if (typeof node.data?.hProperties?.["data-highlight-color"] === "string") highlights.push(toString(node));
  });
  assert.deepEqual(highlights, ["자산 = 부채 + 자본", "재무회계 = 외부, 관리회계 = 내부."]);
});

test("study syntax creates revealable blanks and reviewable flashcards", () => {
  const source = "액체가 기체로 변하는 현상은 {{기화}}이다.\n\n> [!FLASHCARD]\n> Q: 응고란 무엇인가?\n> A: 액체가 고체로 변하는 상태 변화이다.";
  const tree = parseMarkdown(source, "md");
  let blankAnswer = "";
  let cardId = "";
  const results: string[] = [];

  visit(tree, node => {
    const properties = node.data?.hProperties;
    if (properties?.["data-blank-answer"]) blankAnswer = String(properties["data-blank-answer"]);
    if (properties?.["data-card-id"] && properties.className?.includes("study-flashcard")) cardId = String(properties["data-card-id"]);
    if (properties?.["data-card-result"]) results.push(String(properties["data-card-result"]));
  });

  assert.equal(blankAnswer, "기화");
  assert.match(cardId, /^card-/);
  assert.deepEqual(results, ["wrong", "unsure", "correct"]);
});

test("study syntax keeps bilingual quiz translations behind separate controls", () => {
  const source = "> [!QUIZ]\n> What is a business process?\n\n> [!TRANSLATION]\n> 비즈니스 프로세스란 무엇인가?\n\n> [!ANSWER]\n> A logically related set of activities.\n\n> [!ANSWER-TRANSLATION]\n> 논리적으로 연결된 활동의 집합이다.";
  const tree = parseMarkdown(source, "md");
  const details: Array<{ classes: unknown; label: string }> = [];
  visit(tree, node => {
    if (node.data?.hName !== "details") return;
    details.push({ classes: node.data.hProperties?.className, label: toString(node) });
  });
  assert.equal(details.length, 3);
  assert.deepEqual(details.map(item => item.classes), [
    ["study-translation", "study-question-translation"],
    ["study-answer"],
    ["study-translation", "study-answer-translation"],
  ]);
  assert.match(details[0].label, /문제 한국어 번역 보기/);
  assert.match(details[2].label, /정답 한국어 번역 보기/);
});

test("multiple-choice quiz options become selectable answer controls", () => {
  const source = "> [!QUIZ]\n> Which system handles transactions?\n>\n> **A.** DSS\n>\n> **B.** TPS\n>\n> **C.** ESS\n\n> [!TRANSLATION]\n> 거래를 처리하는 시스템은?\n>\n> **A.** DSS\n>\n> **B.** TPS\n>\n> **C.** ESS\n\n> [!ANSWER]\n> **B. TPS**\n>\n> Routine transactions are handled by TPS.";
  const tree = parseMarkdown(source, "md");
  const choices: string[] = [];
  let answer = "";
  let confirmFound = false;
  let feedbackFound = false;
  let manualResultFound = false;
  visit(tree, node => {
    const properties = node.data?.hProperties;
    if (properties?.["data-quiz-choice"]) choices.push(String(properties["data-quiz-choice"]));
    if (properties?.["data-quiz-answer"]) answer = String(properties["data-quiz-answer"]);
    if (Object.hasOwn(properties ?? {}, "data-quiz-confirm")) confirmFound = true;
    if (Object.hasOwn(properties ?? {}, "data-quiz-feedback")) feedbackFound = true;
    if (Object.hasOwn(properties ?? {}, "data-quiz-result")) manualResultFound = true;
  });
  assert.deepEqual(choices, ["A", "B", "C", "A", "B", "C"]);
  assert.equal(answer, "B");
  assert.equal(confirmFound, true);
  assert.equal(feedbackFound, true);
  assert.equal(manualResultFound, false);
});

test("study syntax renders progressive hints and a solution as separate disclosures", () => {
  const source = "> [!HINT 1]\n> 먼저 어떤 개념이 필요한지 떠올려 보세요.\n\n> [!HINT 2]\n> 식에 값을 대입해 보세요.\n\n> [!HINT 3]\n> 마지막 연산을 수행하세요.\n\n> [!SOLUTION]\n> 정답을 확인하고 풀이 이유를 설명하세요.";
  const tree = parseMarkdown(source, "md");
  const hints: Array<{ level: unknown; label: string }> = [];
  visit(tree, node => {
    if (node.data?.hName !== "details" || !node.data.hProperties?.className?.includes("study-hint")) return;
    hints.push({ level: node.data.hProperties["data-hint-level"], label: toString(node) });
  });
  assert.deepEqual(hints.map(item => item.level), ["1", "2", "3", "solution"]);
  assert.match(hints[0].label, /힌트 1 보기/);
  assert.match(hints[3].label, /풀이 확인/);
});

test("quiz answers remain connected when progressive hints appear before the answer", () => {
  const source = "> [!QUIZ]\n> 어려운 문제\n\n> [!HINT 1]\n> 방향만 확인하세요.\n\n> [!HINT 2]\n> 핵심 개념을 적용하세요.\n\n> [!ANSWER]\n> 정답과 해설";
  const tree = parseMarkdown(source, "md");
  let answerFound = false;
  visit(tree, node => {
    if (node.data?.hName === "details" && node.data.hProperties?.className?.includes("study-answer")) answerFound = true;
  });
  assert.equal(answerFound, true);
});


test("[!ASK] splits a beginner's question from its answer", () => {
  const tree = parseMarkdown("> [!ASK]\n> API가 그냥 서버 아닌가요?\n>\n> 서버는 일을 하는 컴퓨터예요.\n>\n> API는 그 서버에 일을 시키는 약속이에요.", "md");
  const aside = tree.children[0];
  assert.equal(aside.data?.hProperties?.["data-study-callout"], "ask");
  const [question, answer] = (aside as { children: { data?: { hProperties?: Record<string, unknown> } }[] }).children;
  assert.deepEqual(question.data?.hProperties?.className, ["study-ask-question"]);
  assert.equal(toString(question), "API가 그냥 서버 아닌가요?");
  assert.deepEqual(answer.data?.hProperties?.className, ["study-ask-answer"]);
  assert.equal(toString(answer), "서버는 일을 하는 컴퓨터예요.API는 그 서버에 일을 시키는 약속이에요.");
});

test("line breaks typed inside boxes stay line breaks", () => {
  const tree = parseMarkdown("> [!BOARD]\n> 첫 줄\n> ==둘째== 줄\n\n> 일반 인용\n> 다음 줄\n\n본문 한 줄\n이어지는 줄", "md");
  const breaks: string[] = [];
  visit(tree, "break", (_node, _index, parent) => { breaks.push(toString(parent!)); });
  assert.deepEqual(breaks, ["첫 줄둘째 줄", "일반 인용다음 줄"]);
});
