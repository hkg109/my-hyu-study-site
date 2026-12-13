import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkMdx from "remark-mdx";
import remarkGfm from "remark-gfm";
import { visit } from "unist-util-visit";
import { toString } from "mdast-util-to-string";
import GithubSlugger from "github-slugger";
import type { Blockquote, Paragraph, Parent, PhrasingContent, Root, RootContent, Text } from "mdast";
import type { Properties } from "hast";
import type { Heading } from "@/types/content";
import { shortAnswerKey } from "./short-answer";

const CALLOUTS = {
  DEFINITION: { type: "definition", label: "정의" },
  EXAM: { type: "exam", label: "시험 포인트" },
  CAUTION: { type: "caution", label: "주의" },
  EXAMPLE: { type: "example", label: "예시" },
  ADVANCED: { type: "advanced", label: "심화" },
  // Textbook-style boxes used in the printable study notes.
  CONCEPT: { type: "concept", label: "개념" },
  BOARD: { type: "board", label: "판서" },
  NOTE: { type: "note", label: "해설" },
  // A beginner's question and its answer, shown as a chat exchange.
  ASK: { type: "ask", label: "질문" },
  TRAP: { type: "trap", label: "오답 주의" },
  PROBLEM: { type: "problem", label: "예제" },
  CHECK: { type: "check", label: "확인 문제" },
} as const;
const BLOCK_TYPES = new Set(["heading", "paragraph", "blockquote", "list", "table"]);

function stableHash(value: string) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

function setProperties(node: RootContent, properties: Properties, hName?: string) {
  node.data = { ...node.data, ...(hName ? { hName } : {}), hProperties: { ...node.data?.hProperties, ...properties } };
}

function transformHighlights(tree: Root) {
  visit(tree, "text", (node: Text, index, parent: Parent | undefined) => {
    if (index === undefined || !parent || parent.type === "inlineCode" || parent.type === "code") return;
    const expression = /==(?:(yellow|blue|red|green|purple):)?((?:[^=\n]|=(?!=))+?)==/g;
    if (!expression.test(node.value)) return;
    expression.lastIndex = 0;
    const children: PhrasingContent[] = [];
    let cursor = 0;
    for (const match of node.value.matchAll(expression)) {
      const offset = match.index ?? 0;
      if (offset > cursor) children.push({ type: "text", value: node.value.slice(cursor, offset) });
      const color = match[1] ?? "yellow";
      children.push({
        type: "emphasis",
        children: [{ type: "text", value: match[2] }],
        data: { hName: "mark", hProperties: { className: ["study-mark", `study-mark-${color}`], "data-highlight-color": color } },
      });
      cursor = offset + match[0].length;
    }
    if (cursor < node.value.length) children.push({ type: "text", value: node.value.slice(cursor) });
    parent.children.splice(index, 1, ...children as RootContent[]);
    return index + children.length;
  });
}

function transformBlanks(tree: Root) {
  visit(tree, "text", (node: Text, index, parent: Parent | undefined) => {
    if (index === undefined || !parent || parent.type === "inlineCode" || parent.type === "code") return;
    const expression = /\{\{([^{}\n]+)\}\}/g;
    if (!expression.test(node.value)) return;
    expression.lastIndex = 0;
    const children: PhrasingContent[] = [];
    let cursor = 0;
    for (const match of node.value.matchAll(expression)) {
      const offset = match.index ?? 0;
      if (offset > cursor) children.push({ type: "text", value: node.value.slice(cursor, offset) });
      children.push({ type: "emphasis", children: [{ type: "text", value: match[1] }], data: { hName: "button", hProperties: { type: "button", className: ["study-blank"], "data-blank-answer": match[1], "aria-label": "빈칸 정답 확인", "aria-expanded": "false" } } });
      cursor = offset + match[0].length;
    }
    if (cursor < node.value.length) children.push({ type: "text", value: node.value.slice(cursor) });
    parent.children.splice(index, 1, ...children as RootContent[]);
    return index + children.length;
  });
}

function transformCallouts(tree: Root) {
  visit(tree, "blockquote", (node: Blockquote) => {
    const first = node.children[0];
    if (first?.type !== "paragraph") return;
    const marker = first.children[0];
    if (marker?.type !== "text") return;
    // `> [!PAGEBREAK]` starts a new printed page and is invisible on screen.
    if (/^\[!PAGEBREAK\]\s*$/.test(marker.value) && first.children.length === 1 && node.children.length === 1) {
      node.children = [];
      setProperties(node, { className: ["print-page-break"], "aria-hidden": "true" }, "div");
      return;
    }
    const match = new RegExp(`^\\[!(${Object.keys(CALLOUTS).join("|")})\\](?:\\s*\\n?|\\s+)`).exec(marker.value);
    if (!match) return;
    const callout = CALLOUTS[match[1] as keyof typeof CALLOUTS];
    marker.value = marker.value.slice(match[0].length);
    if (!marker.value && first.children.length === 1) node.children.shift();
    // [!ASK]: the first paragraph is the question, everything after it is one answer bubble.
    if (callout.type === "ask" && node.children.length > 1) {
      const [question, ...answer] = node.children;
      setProperties(question, { className: ["study-ask-question"] });
      node.children = [question, { type: "blockquote", children: answer, data: { hName: "div", hProperties: { className: ["study-ask-answer"] } } } as Blockquote];
    }
    setProperties(node, {
      className: ["study-callout", `study-callout-${callout.type}`],
      role: "note",
      "data-study-callout": callout.type,
      "data-callout-label": callout.label,
    }, "aside");
  });
}

// Inside `>` boxes every typed line break stays a line break, instead of folding into a space.
function keepBoxLineBreaks(tree: Root) {
  visit(tree, "blockquote", (box: Blockquote) => {
    visit(box, "text", (node: Text, index, parent: Parent | undefined) => {
      if (index === undefined || !parent || !node.value.includes("\n")) return;
      const parts = node.value.split("\n");
      const children = parts.flatMap((value, i) => [...(i ? [{ type: "break" } as PhrasingContent] : []), ...(value ? [{ type: "text", value } as Text] : [])]);
      parent.children.splice(index, 1, ...children as RootContent[]);
      return index + children.length;
    });
  });
}

type StudyBlockType = "QUIZ" | "ANSWER" | "TRANSLATION" | "ANSWER-TRANSLATION";

function hasBlockMarker(node: RootContent | undefined, type: StudyBlockType) {
  if (node?.type !== "blockquote") return false;
  const first = node.children[0];
  if (first?.type !== "paragraph") return false;
  const marker = first.children[0];
  return marker?.type === "text" && new RegExp(`^\\[!${type}\\]\\s*`).test(marker.value);
}

function removeBlockMarker(node: Blockquote, type: StudyBlockType) {
  const first = node.children[0];
  if (first?.type !== "paragraph") return false;
  const marker = first.children[0];
  if (marker?.type !== "text") return false;
  const match = new RegExp(`^\\[!${type}\\]\\s*`).exec(marker.value);
  if (!match) return false;
  marker.value = marker.value.slice(match[0].length);
  if (!marker.value && first.children.length === 1) node.children.shift();
  return true;
}

function hasHintMarker(node: RootContent | undefined) {
  if (node?.type !== "blockquote") return false;
  const first = node.children[0];
  if (first?.type !== "paragraph") return false;
  const marker = first.children[0];
  return marker?.type === "text" && /^\[!(?:HINT(?: [1-3])?|SOLUTION)\]\s*/.test(marker.value);
}

function choiceLetter(node: RootContent | undefined) {
  if (node?.type !== "paragraph") return undefined;
  const first = node.children[0];
  if (first?.type !== "strong") return undefined;
  return /^([A-Z])\.$/.exec(toString(first).trim())?.[1];
}

function transformChoiceParagraphs(block: Blockquote, quizId: string) {
  const choices = block.children.flatMap(node => {
    const letter = choiceLetter(node);
    return letter ? [{ node: node as Paragraph, letter }] : [];
  });
  if (choices.length < 2) return [];
  for (const { node, letter } of choices) {
    setProperties(node, {
      type: "button",
      className: ["study-quiz-choice"],
      "data-quiz-id": quizId,
      "data-quiz-choice": letter,
      "aria-pressed": "false",
    }, "button");
  }
  return choices.map(choice => choice.letter);
}

function quizCheckControls(quizId: string, prompt = "보기를 선택해 주세요.") {
  return {
    type: "paragraph",
    children: [
      {
        type: "emphasis",
        children: [{ type: "text", value: "정답 확인" }],
        data: { hName: "button", hProperties: { type: "button", className: ["study-quiz-confirm"], "data-quiz-id": quizId, "data-quiz-confirm": "", disabled: true } },
      },
      {
        type: "emphasis",
        children: [{ type: "text", value: prompt }],
        data: { hName: "span", hProperties: { className: ["study-quiz-feedback"], "data-quiz-id": quizId, "data-quiz-feedback": "", role: "status", "aria-live": "polite" } },
      },
    ],
    data: { hName: "div", hProperties: { className: ["study-quiz-check"] } },
  } as RootContent;
}

// A line to write on: "Answer: ____", "답: ____" or "(a): ____".
const ANSWER_LINE = /^(?:Answer|답|정답|\([a-h]\))\s*:?\s*_{4,}$/i;

/** Replaces the answer line of a short-answer question with input boxes. Returns its key, or undefined when it can't be graded. */
function transformAnswerLine(quiz: Blockquote, answer: Blockquote, quizId: string) {
  const lines = quiz.children.filter(node => node.type === "paragraph" && ANSWER_LINE.test(toString(node).trim()));
  const lead = answer.children[0];
  const bold = lead?.type === "paragraph" ? lead.children.find(node => toString(node).trim()) : undefined;
  if (!lines.length || bold?.type !== "strong") return undefined;
  const text = toString(bold);
  const also = answer.children.map(node => /^인정 답안:\s*(.+)/.exec(toString(node))?.[1]).find(Boolean);
  const key = shortAnswerKey(text, also);
  if (!key) return undefined;
  const boxes = key.map((items, index) => {
    const label = key.length > 1 ? `(${"abcdefgh"[index]})` : "답";
    return {
      type: "paragraph",
      children: [
        { type: "text", value: label },
        { type: "emphasis", children: [], data: { hName: "input", hProperties: {
          type: "text", className: ["study-short-input"], "data-quiz-id": quizId, "data-quiz-input": "", "aria-label": key.length > 1 ? `${label} 답 입력` : "답 입력",
          placeholder: items.length > 1 ? "여러 개면 쉼표로 구분" : "답 입력", maxLength: 300, autoComplete: "off", autoCapitalize: "off", spellCheck: "false", enterKeyHint: "done",
        } } },
      ],
      data: { hName: "label", hProperties: { className: ["study-short-line"] } },
    } as RootContent;
  });
  const at = quiz.children.indexOf(lines[0]);
  quiz.children = quiz.children.filter(node => !lines.includes(node));
  quiz.children.splice(at, 0, ...boxes as never[]);
  return { key: JSON.stringify(key), text };
}

function transformQuizzes(tree: Root) {
  for (let index = 0; index < tree.children.length; index += 1) {
    const quiz = tree.children[index];
    if (quiz.type !== "blockquote" || !removeBlockMarker(quiz, "QUIZ")) continue;
    const quizId = `quiz-${stableHash(toString(quiz))}`;
    const linkedTranslations: Blockquote[] = [];
    let answerIndex = index + 1;
    while (hasBlockMarker(tree.children[answerIndex], "TRANSLATION") || hasHintMarker(tree.children[answerIndex])) {
      const linked = tree.children[answerIndex];
      if (linked?.type === "blockquote" && hasBlockMarker(linked, "TRANSLATION")) linkedTranslations.push(linked);
      answerIndex += 1;
    }
    const answer = tree.children[answerIndex];
    if (answer?.type !== "blockquote" || !removeBlockMarker(answer, "ANSWER")) {
      setProperties(quiz, { className: ["study-quiz"], "data-quiz-id": quizId, "data-callout-label": "확인 문제" }, "section");
      continue;
    }
    const answerLetter = /^([A-Z])\./.exec(toString(answer).trim())?.[1];
    const letters = transformChoiceParagraphs(quiz, quizId);
    const isMultipleChoice = Boolean(answerLetter && letters.includes(answerLetter));
    if (isMultipleChoice) {
      for (const translation of linkedTranslations) {
        transformChoiceParagraphs(translation, quizId);
        setProperties(translation, { "data-quiz-id": quizId });
      }
      quiz.children.push(quizCheckControls(quizId) as never);
    }
    const short = isMultipleChoice ? undefined : transformAnswerLine(quiz, answer, quizId);
    if (short) quiz.children.push(quizCheckControls(quizId, "답을 입력해 주세요.") as never);
    setProperties(quiz, {
      className: ["study-quiz", ...(isMultipleChoice ? ["study-quiz-mcq"] : short ? ["study-quiz-short"] : [])],
      "data-quiz-id": quizId,
      ...(isMultipleChoice ? { "data-quiz-answer": answerLetter } : short ? { "data-quiz-key": short.key, "data-quiz-key-text": short.text } : {}),
      "data-callout-label": isMultipleChoice ? "객관식 문제" : short ? "단답형 문제" : "확인 문제",
    }, "section");
    const summary = { type: "paragraph", children: [{ type: "text", value: isMultipleChoice || short ? "정답·해설 보기" : "정답 확인" }], data: { hName: "summary", hProperties: { className: ["study-answer-summary"] } } } as RootContent;
    const controls = { type: "paragraph", children: ([
      ["correct", "맞음"], ["unsure", "헷갈림"], ["wrong", "틀림"],
    ] as const).map(([result, label]) => ({ type: "emphasis", children: [{ type: "text", value: label }], data: { hName: "button", hProperties: { type: "button", "data-quiz-id": quizId, "data-quiz-result": result } } })), data: { hName: "div", hProperties: { className: ["study-quiz-results"] } } } as RootContent;
    answer.children.unshift(summary as never);
    if (!isMultipleChoice) answer.children.push(controls as never);
    setProperties(answer, { className: ["study-answer"], "data-quiz-id": quizId, ...(isMultipleChoice ? { "data-quiz-answer": answerLetter } : {}) }, "details");
  }
}

function transformTranslations(tree: Root) {
  visit(tree, "blockquote", (node: Blockquote) => {
    const isAnswer = hasBlockMarker(node, "ANSWER-TRANSLATION");
    const type: StudyBlockType = isAnswer ? "ANSWER-TRANSLATION" : "TRANSLATION";
    if (!removeBlockMarker(node, type)) return;
    const label = isAnswer ? "정답 한국어 번역 보기" : "문제 한국어 번역 보기";
    const summary = { type: "paragraph", children: [{ type: "text", value: label }], data: { hName: "summary", hProperties: { className: ["study-translation-summary"] } } } as RootContent;
    node.children.unshift(summary as never);
    setProperties(node, { className: ["study-translation", isAnswer ? "study-answer-translation" : "study-question-translation"] }, "details");
  });
}

function transformHints(tree: Root) {
  visit(tree, "blockquote", (node: Blockquote) => {
    const first = node.children[0];
    if (first?.type !== "paragraph") return;
    const marker = first.children[0];
    if (marker?.type !== "text") return;
    const match = /^\[!(HINT(?: [1-3])?|SOLUTION)\]\s*/.exec(marker.value);
    if (!match) return;

    const isSolution = match[1] === "SOLUTION";
    const hintNumber = isSolution ? "" : match[1].split(" ")[1] ?? "";
    const label = isSolution ? "풀이 확인" : hintNumber ? `힌트 ${hintNumber} 보기` : "힌트 보기";
    marker.value = marker.value.slice(match[0].length);
    if (!marker.value && first.children.length === 1) node.children.shift();
    const summary = { type: "paragraph", children: [{ type: "text", value: label }], data: { hName: "summary", hProperties: { className: ["study-hint-summary"] } } } as RootContent;
    node.children.unshift(summary as never);
    setProperties(node, {
      className: ["study-hint", isSolution ? "study-hint-solution" : "study-hint-step"],
      "data-hint-level": isSolution ? "solution" : hintNumber || "hint",
    }, "details");
  });
}

function transformFlashcards(tree: Root) {
  for (const node of tree.children) {
    if (node.type !== "blockquote") continue;
    const raw = toString(node);
    const match = /^\[!FLASHCARD\]\s*Q:\s*(.+?)\s+A:\s*([\s\S]+)$/i.exec(raw);
    if (!match) continue;
    const cardId = `card-${stableHash(`${match[1]}:${match[2]}`)}`;
    node.children = [
      { type: "paragraph", children: [{ type: "text", value: match[1].trim() }], data: { hName: "summary", hProperties: { className: ["study-flashcard-question"] } } },
      { type: "paragraph", children: [{ type: "text", value: match[2].trim() }], data: { hProperties: { className: ["study-flashcard-answer"] } } },
      { type: "paragraph", children: (["wrong", "unsure", "correct"] as const).map(result => ({ type: "emphasis", children: [{ type: "text", value: result === "wrong" ? "모름" : result === "unsure" ? "헷갈림" : "알고 있음" }], data: { hName: "button", hProperties: { type: "button", "data-card-id": cardId, "data-card-result": result } } })), data: { hName: "div", hProperties: { className: ["study-card-results"] } } },
    ] as never;
    setProperties(node, { className: ["study-flashcard"], "data-card-id": cardId }, "details");
  }
}

function assignBlockIds(tree: Root) {
  const occurrences = new Map<string, number>();
  visit(tree, node => {
    if (!BLOCK_TYPES.has(node.type)) return;
    const content = toString(node).replace(/\s+/g, " ").trim();
    if (!content) return;
    const base = `${node.type}-${stableHash(`${node.type}:${content}`)}`;
    const count = (occurrences.get(base) ?? 0) + 1;
    occurrences.set(base, count);
    setProperties(node as RootContent, { "data-block-id": count === 1 ? base : `${base}-${count}` });
  });
}

export function remarkStudySyntax() {
  return (tree: Root) => {
    transformHighlights(tree);
    transformBlanks(tree);
    transformQuizzes(tree);
    transformTranslations(tree);
    transformHints(tree);
    transformFlashcards(tree);
    transformCallouts(tree);
    keepBoxLineBreaks(tree);
    assignBlockIds(tree);
  };
}

export function parseMarkdown(source: string, format: "md" | "mdx" = "mdx"): Root {
  const parser = unified().use(remarkParse).use(remarkGfm);
  if (format === "mdx") parser.use(remarkMdx);
  parser.use(remarkStudySyntax);
  return parser.runSync(parser.parse(source)) as Root;
}

function normalizeHeadings(tree: Root) {
  let inSection = false;
  for (const node of tree.children) {
    if (node.type !== "heading") continue;
    if (node.depth === 1) { node.depth = 2; inSection = true; }
    else if (inSection) node.depth = Math.min(node.depth + 1, 6) as typeof node.depth;
  }
}

// Answers, hints, translations and flashcards render as closed <details>; so do <Answer> and raw <details>.
const isCollapsed = (node: { type: string; name?: unknown; data?: { hName?: string } }) =>
  node.data?.hName === "details" || ((node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") && (node.name === "Answer" || node.name === "details"));

export function getHeadings(source: string, format: "md" | "mdx" = "mdx"): Heading[] {
  const headings: Heading[] = [];
  const slugger = new GithubSlugger();
  const tree = parseMarkdown(source, format);
  normalizeHeadings(tree);
  // Every heading still takes its slug, in document order, so ids match remarkDocumentHeadings;
  // headings inside collapsed blocks are left out so the TOC never reveals folded answers.
  const walk = (node: RootContent | Root, hidden: boolean) => {
    const collapsed = hidden || isCollapsed(node as Parameters<typeof isCollapsed>[0]);
    if (node.type === "heading" && node.depth >= 2 && node.depth <= 4) {
      const text = toString(node);
      const id = slugger.slug(text);
      if (!collapsed) headings.push({ id, text, level: node.depth });
    }
    if ("children" in node) for (const child of node.children) walk(child as RootContent, collapsed);
  };
  walk(tree, false);
  return headings;
}

export function remarkDocumentHeadings() {
  return (tree: Root) => {
    const slugger = new GithubSlugger();
    // The page header already owns the document's H1.
    normalizeHeadings(tree);
    visit(tree, "heading", node => {
      if (node.depth >= 2 && node.depth <= 4) {
        node.data = { ...node.data, hProperties: { ...node.data?.hProperties, id: slugger.slug(toString(node)) } };
      }
    });
  };
}

export function markdownText(source: string, format: "md" | "mdx" = "mdx") {
  const values: string[] = [];
  visit(parseMarkdown(source, format), node => {
    if (node.type === "text" || node.type === "inlineCode" || node.type === "code") values.push(node.value);
  });
  return values.join(" ").replace(/\s+/g, " ").trim();
}
