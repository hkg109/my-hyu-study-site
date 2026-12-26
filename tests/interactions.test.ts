import test from "node:test";
import assert from "node:assert/strict";
import { rubberBand } from "../lib/motion";
import { navDirection } from "../lib/navigation";
import { moveVisible, parseOrder, sortRecords } from "../lib/review-order";
import type { StudyRecord } from "../lib/study-store";

const record = (id: string, updatedAt: string, extra: Partial<StudyRecord> = {}): StudyRecord => ({ id, documentPath: "/lectures/a", blockId: id, type: "highlight", createdAt: updatedAt, updatedAt, ...extra });

test("pages slide by depth, then by place in the menu or list", () => {
  assert.equal(navDirection("/lectures", "/lectures/a/b/c"), "forward");
  assert.equal(navDirection("/lectures/a/b/c/lecture-02", "/lectures/a/b/c"), "back");
  assert.equal(navDirection("/lectures/a/b/c/lecture-02", "/lectures/a/b/c/lecture-10"), "forward");
  assert.equal(navDirection("/lectures/a/b/c/lecture-10", "/lectures/a/b/c/lecture-02"), "back");
  assert.equal(navDirection("/practice", "/lectures"), "back");
});

test("rubber band slows down and stays under its limit", () => {
  assert.equal(rubberBand(0, 48), 0);
  assert.ok(rubberBand(50, 48) < 50 && rubberBand(100, 48) > rubberBand(50, 48));
  assert.ok(rubberBand(10_000, 48) < 48);
});

test("review records sort by need, time or a hand-made order", () => {
  const records = [record("old", "2026-01-01"), record("new", "2026-01-03"), record("wrong", "2026-01-02", { type: "quiz", quizResult: "wrong" })];
  const ids = (sort: Parameters<typeof sortRecords>[1], custom: string[] = []) => sortRecords(records, sort, custom).map(item => item.id);
  assert.deepEqual(ids("priority"), ["wrong", "old", "new"]);
  assert.deepEqual(ids("recent"), ["new", "wrong", "old"]);
  assert.deepEqual(ids("oldest"), ["old", "wrong", "new"]);
  assert.deepEqual(ids("custom", ["new", "old"]), ["new", "old", "wrong"]);
});

test("moving a filtered record leaves the hidden ones in place", () => {
  assert.deepEqual(moveVisible(["a", "x", "b", "c"], ["a", "b", "c"], "a", 2), ["b", "x", "c", "a"]);
  assert.deepEqual(parseOrder('["a",1,"b"]'), ["a", "b"]);
  assert.deepEqual(parseOrder("broken"), []);
});
