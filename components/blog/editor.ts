import { languages } from "@codemirror/language-data";
import { oneDark } from "@codemirror/theme-one-dark";
import { CrepeBuilder } from "@milkdown/crepe/builder";
import { blockEdit } from "@milkdown/crepe/feature/block-edit";
import { codeMirror } from "@milkdown/crepe/feature/code-mirror";
import { cursor } from "@milkdown/crepe/feature/cursor";
import { linkTooltip } from "@milkdown/crepe/feature/link-tooltip";
import { listItem } from "@milkdown/crepe/feature/list-item";
import { placeholder } from "@milkdown/crepe/feature/placeholder";
import { table } from "@milkdown/crepe/feature/table";
import { toolbar } from "@milkdown/crepe/feature/toolbar";
import { toggleLinkCommand } from "@milkdown/kit/component/link-tooltip";
import { commandsCtx, editorViewCtx } from "@milkdown/kit/core";
import type { Ctx } from "@milkdown/kit/ctx";
import { clearTextInCurrentBlockCommand } from "@milkdown/kit/preset/commonmark";
import { Plugin, TextSelection } from "@milkdown/kit/prose/state";
import { $prose, $useKeymap } from "@milkdown/kit/utils";
import { highlight, highlightToMarkdown, toggleHighlight } from "./highlight";
import { photoFiles, photoView, pickPhotos, postLook } from "./photos";
import "@milkdown/crepe/theme/common/prosemirror.css";
import "@milkdown/crepe/theme/common/block-edit.css";
import "@milkdown/crepe/theme/common/code-mirror.css";
import "@milkdown/crepe/theme/common/cursor.css";
import "@milkdown/crepe/theme/common/link-tooltip.css";
import "@milkdown/crepe/theme/common/list-item.css";
import "@milkdown/crepe/theme/common/placeholder.css";
import "@milkdown/crepe/theme/common/toolbar.css";
import "@milkdown/crepe/theme/common/table.css";

const icon = (path: string) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
const PHOTO_ICON = icon('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>');
const BOX_ICON = icon('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>');
const MARKER_ICON = icon('<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>');

/** Turns the current line into a `> [!NOTE]` box with the cursor inside. */
function insertBox(ctx: Ctx, marker: string) {
  ctx.get(commandsCtx).call(clearTextInCurrentBlockCommand.key);
  const view = ctx.get(editorViewCtx);
  const { schema, selection: { $from } } = view.state;
  const line = (text?: string) => schema.nodes.paragraph.create(null, text ? schema.text(text) : null);
  const box = schema.nodes.blockquote.create(null, [line(`[!${marker}]`), line()]);
  const start = $from.before();
  const tr = view.state.tr.replaceWith(start, $from.after(), [box, line()]);
  view.dispatch(tr.setSelection(TextSelection.create(tr.doc, start + box.nodeSize - 2)).scrollIntoView());
  view.focus();
}

const linkKeymap = $useKeymap("postLinkKeymap", { AddLink: { shortcuts: ["Mod-k"], command: ctx => () => ctx.get(commandsCtx).call(toggleLinkCommand.key) } });

export interface PostEditorOptions { root: HTMLElement; markdown: string; dark: boolean; onChange: () => void; onError: (message: string) => void }

/** The post body editor: one surface to write on, markdown in and markdown out. */
export function createPostEditor({ root, markdown, dark, onChange, onError }: PostEditorOptions) {
  const builder = new CrepeBuilder({
    root, defaultValue: markdown, ariaLabel: "본문",
    locale: {
      "common.confirm": "확인",
      "format.bold": "굵게", "format.italic": "기울임", "format.strikethrough": "취소선", "format.inlineCode": "코드", "format.link": "링크", "format.footnote": "각주",
      "block.heading1": "제목 1", "block.heading2": "제목 2", "block.heading3": "제목 3", "block.quote": "인용", "block.divider": "구분선", "block.table": "표",
      "slashMenu.textGroup": "글", "slashMenu.listGroup": "목록", "slashMenu.advancedGroup": "넣기", "slashMenu.text": "본문", "slashMenu.bulletList": "글머리 목록", "slashMenu.orderedList": "번호 목록", "slashMenu.taskList": "할 일 목록", "slashMenu.codeBlock": "코드",
      "blockHandle.add": "아래에 추가", "link.placeholder": "링크 주소 붙여넣기", "link.copy": "링크 복사", "link.edit": "링크 고치기", "link.remove": "링크 지우기",
      "code.searchLanguage": "언어 찾기", "code.noResult": "없음", "code.noLanguage": "일반 글자", "code.copy": "복사", "code.edit": "고치기", "code.hide": "숨기기", "code.preview": "미리보기",
      "table.addRow": "줄 추가", "table.addColumn": "칸 추가", "table.deleteRow": "줄 삭제", "table.deleteColumn": "칸 삭제", "table.alignLeft": "왼쪽 맞춤", "table.alignCenter": "가운데 맞춤", "table.alignRight": "오른쪽 맞춤",
    },
  });
  builder
    .addFeature(cursor).addFeature(listItem).addFeature(linkTooltip).addFeature(table)
    .addFeature(placeholder, { text: "내용을 적어 보세요. / 를 누르면 사진, 표, 코드를 넣을 수 있어요.", mode: "doc" })
    .addFeature(codeMirror, { languages, theme: dark ? oneDark : [] })
    .addFeature(toolbar, { buildToolbar: groups => { groups.getGroup("formatting").addItem("highlight", { icon: MARKER_ICON, label: "형광펜", shortcut: "Ctrl+Shift+H", active: () => false, onRun: ctx => ctx.get(commandsCtx).call(toggleHighlight.key) }); } })
    .addFeature(blockEdit, {
      textGroup: { h4: null, h5: null, h6: null },
      buildMenu: groups => {
        groups.getGroup("advanced")
          .addItem("photo", { label: "사진", icon: PHOTO_ICON, onRun: ctx => { ctx.get(commandsCtx).call(clearTextInCurrentBlockCommand.key); pickPhotos(ctx, onError); } })
          .addItem("note", { label: "안내 상자", icon: BOX_ICON, onRun: (ctx: Ctx) => insertBox(ctx, "NOTE") })
          .addItem("caution", { label: "주의 상자", icon: BOX_ICON, onRun: (ctx: Ctx) => insertBox(ctx, "CAUTION") })
          .addItem("concept", { label: "개념 상자", icon: BOX_ICON, onRun: (ctx: Ctx) => insertBox(ctx, "CONCEPT") });
      },
    });
  builder.editor.config(highlightToMarkdown).use(highlight).use(photoFiles(onError)).use(photoView).use(postLook).use(linkKeymap);
  // Milkdown's own change listener skips changes kept out of undo, such as a photo getting its real address.
  builder.editor.use($prose(() => new Plugin({ view: () => ({ update: (view, before) => { if (!before.doc.eq(view.state.doc)) onChange(); } }) })));
  return builder;
}
