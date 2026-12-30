import test from "node:test";
import assert from "node:assert/strict";
import { bundlePageCss } from "../lib/print-document";

test("a subject PDF gives every lecture its own footer and keeps titles from breaking the page rules", () => {
  const css = bundlePageCss("알고리즘", ["차례", '스택 "LIFO" \\ 큐'], true);
  assert.match(css, /@page bundle-0:left[^}]*알고리즘 {2}\| {2}차례/);
  assert.match(css, /@page bundle-1:right[^}]*스택 LIFO {2}큐 {2}\| {2}HJS STUDY/);
  assert.equal(css.match(/@top-right/g)?.length, 2);
  assert.doesNotMatch(bundlePageCss("알고리즘", ["차례"], false), /26학번/);
});
