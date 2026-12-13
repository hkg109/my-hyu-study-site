// Grades typed short answers against the bold answer that opens an explanation, e.g.
// "**Total cost of ownership (TCO)**" or "**(a) Data · (b) Information**", plus its "인정 답안: …" line.

/** One entry per input box: the items it must contain, each with every accepted spelling (already normalized). */
export type ShortAnswerKey = string[][][];

/** Ignores case, spaces, hyphens, punctuation, a leading article and plural endings. */
export function normalizeAnswer(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/['’‘`]/g, "").replace(/&/g, " and ")
    .split(/[^\p{L}\p{N}]+/u).filter(Boolean)
    .filter((word, index, words) => !(index === 0 && words.length > 1 && /^(?:the|an?)$/.test(word)))
    .map(word => word.length > 3 && /[a-z]s$/.test(word) && !word.endsWith("ss") ? word.replace(/ies$/, "y").replace(/s$/, "") : word)
    .join("");
}

/** "TCO" for "Total cost of ownership": its letters appear in the term in order, starting with the first one. */
function isAbbreviationOf(short: string, term: string) {
  if (!/^[A-Z][A-Za-z0-9]{1,6}$/.test(short) || !/[A-Z]/.test(short.slice(1))) return false;
  const letters = short.replace(/s$/, "").toLowerCase();
  const text = term.toLowerCase();
  if (text[0] !== letters[0]) return false;
  let at = 0;
  for (const letter of letters) { at = text.indexOf(letter, at) + 1; if (!at) return false; }
  return true;
}

/** Every accepted spelling of one term, e.g. "Open-source (software)" → open-source, open-source software. */
function spellings(term: string): string[] {
  const dash = term.split(/\s+[—–]\s+/);
  if (dash.length > 1) return [...dash.flatMap(spellings), term];
  const base = term.replace(/\([^)]*\)/g, " ").trim();
  const notes = [...term.matchAll(/\(([^)]*)\)/g)].map(match => match[1].trim());
  const extras = notes.flatMap(note => note.split(/\s*[,/]\s*/)).filter(Boolean);
  return [base, ...notes.map(note => `${base} ${note}`), ...extras.filter(extra =>
    // A lone extra word such as "(software)" completes the term; it isn't an answer by itself.
    (/[\s-]/.test(extra) && !/^(?:of|in|for)\s/i.test(extra))
    || [base, ...extras].some(other => other !== extra && isAbbreviationOf(extra, other))
    || normalizeAnswer(base).startsWith(normalizeAnswer(extra)))];
}

const normalized = (terms: string[]) => [...new Set(terms.map(normalizeAnswer).filter(Boolean))];

/** "(a) Data · (b) Information" → ["Data", "Information"]; undefined when the text has no such labels. */
function labelledParts(text: string) {
  const parts = text.split(/\s*[·,;]?\s*\(([a-h])\)\s*/);
  const labels = parts.filter((_, index) => index % 2);
  return !parts[0] && labels.length > 1 && labels.every((label, index) => label === "abcdefgh"[index]) ? parts.filter((_, index) => index && index % 2 === 0) : undefined;
}

// Commas and semicolons outside parentheses separate items that are all required.
const listItems = (text: string) => text.split(/\s*[,;]\s*(?![^(]*\))/).filter(Boolean);

/** Reads the key from the opening bold answer, or undefined when it is open-ended ("Primary examples: …"). */
export function shortAnswerKey(lead: string, alsoAccepted = ""): ShortAnswerKey | undefined {
  const answer = lead.trim();
  if (!answer || answer.includes(":")) return undefined;
  const also = alsoAccepted.split(/\s+\/\s+/).filter(Boolean);
  const key = (labelledParts(answer) ?? [answer]).map((part, _, parts) => {
    const items = listItems(part);
    if (items.length < 2) return [normalized([...spellings(part), ...(parts.length === 1 ? also.flatMap(spellings) : [])])];
    return items.map(item => normalized([...spellings(item), item.split("/")[0]]));
  });
  return key.every(items => items.every(item => item.length)) ? key : undefined;
}

/** Whether every box holds its answer. Items of a list may come in any order, separated by commas or lines. */
export function gradeShortAnswer(key: ShortAnswerKey, values: string[]) {
  return key.map((items, index) => {
    const value = values[index] ?? "";
    if (items.length === 1) return items[0].includes(normalizeAnswer(value));
    const typed = value.split(/[,;\n]|\s+(?:and|및)\s+/).map(normalizeAnswer).filter(Boolean);
    return typed.length === items.length && items.every(item => typed.some(one => item.includes(one)));
  });
}
