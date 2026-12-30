import assert from "node:assert/strict";
import test from "node:test";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { coverOf, parseTags, photoUrl, readDraft, readPhoto, remarkPhotos, suggestSlug, validPostSlug, withoutPendingPhotos } from "../lib/blog";

const tree = async (markdown: string) => { const processor = unified().use(remarkParse).use(remarkPhotos).use(remarkRehype); return JSON.stringify(await processor.run(processor.parse(markdown))); };

test("photo size and place survive the round trip through the address", () => {
  const photo = { src: "https://x.test/a.webp", width: 60, align: "left" as const, size: [1600, 900] as [number, number] };
  assert.equal(photoUrl(photo), "https://x.test/a.webp#w=60&align=left&size=1600x900");
  assert.deepEqual(readPhoto(photoUrl(photo)), photo);
  assert.equal(photoUrl(readPhoto("https://x.test/a.webp")), "https://x.test/a.webp");
  assert.equal(readPhoto("a.webp#w=9999&align=evil").width, 100);
  assert.equal(readPhoto("a.webp#w=9999&align=evil").align, "center");
});

test("photos become figures, and photos in one paragraph stand side by side", async () => {
  const one = await tree('![](https://x.test/a.webp#w=60&size=16x9 "설명")');
  assert.match(one, /"tagName":"figure"/); assert.match(one, /width:60%/); assert.match(one, /"figcaption"/); assert.doesNotMatch(one, /#w=60/);
  const row = await tree("![](https://x.test/a.webp)![](https://x.test/b.webp)");
  assert.match(row, /post-photo-row/); assert.equal(row.match(/"tagName":"figure"/g)?.length, 2);
  assert.doesNotMatch(await tree("글 ![](https://x.test/a.webp) 글"), /figure/);
});

test("unfinished uploads never reach the saved text", () => {
  assert.equal(withoutPendingPhotos("앞\n\n![](blob:http://localhost/1#w=40 \"설명\")\n\n뒤"), "앞\n\n\n\n뒤");
});

test("post addresses, tags, covers and drafts are checked", () => {
  assert.equal(suggestSlug("Next.js로 만든 블로그"), "next-js");
  assert.ok(validPostSlug(suggestSlug("한글 제목")));
  for (const bad of ["", "한글", "../a", "a--b", "-a", "A", "a".repeat(81), 3]) assert.equal(validPostSlug(bad), false);
  assert.deepEqual(parseTags(" #react, react , ,DB"), ["react", "DB"]);
  assert.equal(coverOf("글\n\n![](https://x.test/a.webp#w=60)"), "https://x.test/a.webp");
  assert.equal(coverOf("글만"), undefined);
  const draft = { title: "t", summary: "", tags: [], body: "b" };
  assert.deepEqual(readDraft({ ...draft, extra: 1 }), draft);
  for (const bad of [null, { ...draft, tags: "x" }, { ...draft, title: "a".repeat(121) }, { ...draft, body: "a".repeat(500_001) }]) assert.ok("error" in readDraft(bad));
});
