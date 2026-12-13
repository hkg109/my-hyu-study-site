import test from "node:test";
import assert from "node:assert/strict";
import { visit } from "unist-util-visit";
import { gradeShortAnswer, shortAnswerKey } from "../lib/short-answer";
import { parseMarkdown } from "../lib/markdown";

const grade = (lead: string, typed: string | string[], also = "") => {
  const key = shortAnswerKey(lead, also);
  assert.ok(key, `${lead} has no key`);
  return gradeShortAnswer(key, [typed].flat()).every(Boolean);
};

test("short answers accept other spellings of the same term", () => {
  for (const typed of ["Total cost of ownership", "total  COST of ownership", "TCO", "tco", "Total cost of ownership (TCO)", "the total cost of ownership"]) assert.ok(grade("Total cost of ownership (TCO)", typed), typed);
  assert.ok(grade("Cross-selling", "cross selling"));
  assert.ok(grade("Switching costs", "switching cost"));
  assert.ok(grade("Communities of practice (COPs)", "community of practice"));
  assert.ok(grade("Moore's law", "Moore’s Law"));
  assert.ok(grade("Open-source (software)", "open source software"));
  assert.ok(grade("XML (Extensible Markup Language)", "extensible markup language"));
  assert.ok(grade("Lifetime value (customer lifetime value, CLTV)", "CLTV"));
  assert.ok(grade("KMS — Knowledge management system", "knowledge management systems"));
  assert.ok(grade("Touch point", "contact point", "customer touch point / contact point"));
});

test("short answers reject wrong, partial and empty answers", () => {
  for (const [lead, typed] of [["Total cost of ownership (TCO)", "cost"], ["Open-source (software)", "software"], ["Composable (ERP)", "ERP"], ["Responsible (AI)", "AI"], ["Consumerization (of IT)", "of IT"], ["Opt-in", "opt-out"], ["Supervised", "unsupervised"], ["Upstream", ""], ["Business process", "business"]]) assert.ok(!grade(lead, typed), `${lead}: ${typed}`);
});

test("labelled parts get one box each and lists need every item in any order", () => {
  assert.ok(grade("(a) Data · (b) Information", ["data", "information"]));
  assert.ok(!grade("(a) Data · (b) Information", ["information", "data"]));
  assert.deepEqual(gradeShortAnswer(shortAnswerKey("(a) Data · (b) Information")!, ["data", ""]), [true, false]);
  assert.ok(grade("Time shifting; space shifting", "space shifting, time shifting"));
  assert.ok(!grade("Time shifting; space shifting", "time shifting"));
  assert.ok(grade("ERP (enterprise systems), SCM, CRM, KMS", "KMS, CRM, SCM and ERP"));
  assert.equal(shortAnswerKey("Primary examples: inbound logistics, operations."), undefined);
});

const boxes = (source: string) => {
  const found = { inputs: 0, quiz: {} as Record<string, unknown> };
  visit(parseMarkdown(source), node => {
    const data = node.data as { hName?: string; hProperties?: Record<string, unknown> } | undefined;
    if (data?.hName === "input") found.inputs += 1;
    if (data?.hName === "section") found.quiz = data.hProperties!;
  });
  return found;
};

test("an answer line becomes an input box only when its answer can be graded", () => {
  const line = "_".repeat(40);
  const one = boxes(`> [!QUIZ]\n> It is called ____.\n>\n> Answer: ${line}\n\n> [!ANSWER]\n> **Touch point**\n>\n> **인정 답안:** contact point\n>\n> 설명\n`);
  assert.equal(one.inputs, 1);
  assert.deepEqual(JSON.parse(String(one.quiz["data-quiz-key"])), [[["touchpoint", "contactpoint"]]]);
  assert.equal(boxes(`> [!QUIZ]\n> Fill both.\n>\n> (a): ${line}\n>\n> (b): ${line}\n\n> [!ANSWER]\n> **(a) Supervised · (b) Unsupervised**\n`).inputs, 2);
  assert.equal(boxes(`> [!QUIZ]\n> Explain.\n>\n> 답: ${line}\n\n> [!ANSWER]\n> 서술형 해설\n`).inputs, 0);
  assert.equal(boxes("> [!QUIZ]\n> Explain.\n\n> [!ANSWER]\n> **Feedback**\n").inputs, 0);
});
