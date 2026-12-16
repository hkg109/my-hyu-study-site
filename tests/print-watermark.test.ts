import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("lecture and practice PDFs use a page-margin watermark with an iPad fallback", () => {
  const css = readFileSync("app/globals.css", "utf8");
  const documentPage = readFileSync("components/lecture/DocumentPage.tsx", "utf8");

  assert.match(css, /@page study-document\s*\{[\s\S]*?@top-right\s*\{\s*content:"26학번 한지석"/);
  assert.match(css, /\.printable-document\s*\{\s*page:study-document;/);
  assert.match(css, /@supports \(-webkit-touch-callout: none\)\s*\{\s*\.document-print-watermark\s*\{\s*display:block;/);
  assert.doesNotMatch(css, /\.document-print-watermark\s*\{[^}]*position:fixed/);
  // The text-layer credit must stay outside the article: an exam paper hides everything else in it.
  assert.match(css, /\.print-ai-credit\s*\{[^}]*color:var\(--background\)/);
  assert.match(documentPage, /<\/article><p className="print-ai-credit"/);
  // No menu: everyone gets the watermark, and only a signed-in admin prints without it.
  const button = readFileSync("components/lecture/PrintLectureButton.tsx", "utf8");
  assert.match(button, /const clean = useAdmin\(\)\.isAdmin;/);
  assert.doesNotMatch(button, /워터마크 선택/);
  assert.match(button, /if \(clean\) \{/);
  assert.match(documentPage, /className="document-main printable-document"/);
});
