import { commandsCtx, remarkStringifyOptionsCtx } from "@milkdown/kit/core";
import type { MilkdownPlugin } from "@milkdown/kit/ctx";
import { markRule } from "@milkdown/kit/prose";
import { toggleMark } from "@milkdown/kit/prose/commands";
import { $command, $inputRule, $markSchema, $remark, $useKeymap } from "@milkdown/kit/utils";
import type { Parent, Root, Text } from "mdast";
import { visit } from "unist-util-visit";

// ==형광펜== and ==red:형광펜==, the site's own syntax (transformHighlights in lib/markdown.ts), as a real mark.
// The site only reads a highlight that holds plain text, so the mark excludes every other one.

const EXPRESSION = /==(?:(yellow|blue|red|green|purple):)?((?:[^=\n]|=(?!=))+?)==/g;
type Highlight = { type: "highlight"; color: string; children: Text[] };

const highlightRemark = $remark("studyHighlight", () => () => (tree: Root) => {
  visit(tree, "text", (node: Text, index, parent: Parent | undefined) => {
    if (index === undefined || !parent) return;
    const parts: (Text | Highlight)[] = [];
    let cursor = 0;
    for (const match of node.value.matchAll(EXPRESSION)) {
      if (match.index > cursor) parts.push({ type: "text", value: node.value.slice(cursor, match.index) });
      parts.push({ type: "highlight", color: match[1] ?? "yellow", children: [{ type: "text", value: match[2] }] });
      cursor = match.index + match[0].length;
    }
    if (!parts.length) return;
    if (cursor < node.value.length) parts.push({ type: "text", value: node.value.slice(cursor) });
    parent.children.splice(index, 1, ...parts as Text[]);
    return index + parts.length;
  });
});

const highlightSchema = $markSchema("highlight", () => ({
  attrs: { color: { default: "yellow", validate: "string" } },
  excludes: "_",
  parseDOM: [{ tag: "mark", getAttrs: dom => ({ color: (dom as HTMLElement).dataset.highlightColor ?? "yellow" }) }],
  toDOM: mark => ["mark", { class: `study-mark study-mark-${mark.attrs.color}`, "data-highlight-color": mark.attrs.color }],
  parseMarkdown: { match: node => node.type === "highlight", runner: (state, node, type) => { state.openMark(type, { color: node.color }); state.next(node.children); state.closeMark(type); } },
  toMarkdown: { match: mark => mark.type.name === "highlight", runner: (state, mark) => { state.withMark(mark, "highlight", undefined, { color: mark.attrs.color }); } },
}));

export const toggleHighlight = $command("ToggleHighlight", ctx => () => toggleMark(highlightSchema.type(ctx)));
const highlightInput = $inputRule(ctx => markRule(/(?<!=)==([^=\s](?:[^=]*[^=\s])?)==$/, highlightSchema.type(ctx)));
const highlightKeymap = $useKeymap("highlightKeymap", { ToggleHighlight: { shortcuts: ["Mod-Shift-h"], command: ctx => () => ctx.get(commandsCtx).call(toggleHighlight.key) } });

export const highlightActive = highlightSchema;
export const highlight: MilkdownPlugin[] = [highlightRemark, highlightSchema, toggleHighlight, highlightInput, highlightKeymap].flat();

/** Teaches the markdown writer the new node. */
export const highlightToMarkdown = (ctx: Parameters<MilkdownPlugin>[0]) => ctx.update(remarkStringifyOptionsCtx, options => ({
  ...options,
  handlers: {
    ...options.handlers,
    highlight: (node: Highlight, _parent: unknown, state: { containerPhrasing: (node: never, info: object) => string }, info: object) =>
      `==${node.color === "yellow" ? "" : `${node.color}:`}${state.containerPhrasing(node as never, { ...info, before: "=", after: "=" })}==`,
  },
}));
