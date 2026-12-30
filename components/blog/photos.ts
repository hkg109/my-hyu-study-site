import { editorViewCtx } from "@milkdown/kit/core";
import type { Ctx } from "@milkdown/kit/ctx";
import { imageSchema } from "@milkdown/kit/preset/commonmark";
import type { Node } from "@milkdown/kit/prose/model";
import { NodeSelection, Plugin, TextSelection } from "@milkdown/kit/prose/state";
import { Decoration, DecorationSet, type EditorView } from "@milkdown/kit/prose/view";
import { $prose, $view } from "@milkdown/kit/utils";
import { MAX_PHOTO_BYTES, PHOTOS_PER_ROW, photoUrl, readPhoto, type Photo, type PhotoAlign } from "@/lib/blog";

// Photos in the post editor: paste, drop or pick files, then resize, align, caption and stand them side by side.
// The markdown they become is described in lib/blog.ts.

const MAX_EDGE = 1920;
const CALLOUT_LABELS: Record<string, string> = { NOTE: "해설", CAUTION: "주의", CONCEPT: "개념", DEFINITION: "정의", EXAMPLE: "예시", EXAM: "시험 포인트", ADVANCED: "심화", BOARD: "판서", TRAP: "오답 주의", PROBLEM: "예제", CHECK: "확인 문제" };

const isPhotoLine = (node: Node | null | undefined): node is Node => {
  if (node?.type.name !== "paragraph" || !node.childCount) return false;
  let photos = true;
  node.forEach(child => { if (child.type.name !== "image" && !(child.isText && !child.text?.trim())) photos = false; });
  return photos;
};
const photoCount = (line: Node) => { let count = 0; line.forEach(child => { if (child.type.name === "image") count += 1; }); return count; };

/** Shrinks a photo to WebP. Drawing it again also drops EXIF data such as where it was taken. GIFs stay as they are (they may move). */
async function shrink(file: File): Promise<{ blob: Blob; size: [number, number] }> {
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error(`${file.name || "사진"}: 이 브라우저가 열 수 없는 형식입니다. JPG나 PNG로 바꿔 주세요.`); });
  const scale = file.type === "image/gif" ? 1 : Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const size: [number, number] = [Math.round(bitmap.width * scale), Math.round(bitmap.height * scale)];
  let blob: Blob | null = file;
  if (file.type !== "image/gif") {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = size;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, ...size);
    blob = await new Promise<Blob | null>(done => canvas.toBlob(done, "image/webp", 0.85));
    if (blob?.type !== "image/webp") throw new Error("이 브라우저는 사진을 WebP로 바꾸지 못합니다. 크롬이나 엣지를 써 주세요.");
  }
  bitmap.close();
  if (!blob || blob.size > MAX_PHOTO_BYTES) throw new Error(`${file.name || "사진"}: 사진 하나는 4MB 이하여야 합니다.`);
  return { blob, size };
}

async function upload(blob: Blob) {
  const response = await fetch("/api/admin/blog/images", { method: "POST", headers: { "Content-Type": blob.type }, body: blob });
  const result = await response.json().catch(() => ({})) as { url?: string; error?: string };
  if (!response.ok || !result.url) throw new Error(result.error ?? "사진을 올리지 못했습니다.");
  return result.url;
}

function findPhoto(view: EditorView, src: string) {
  let found: { pos: number; node: Node } | undefined;
  view.state.doc.descendants((node, pos) => { if (node.type.name === "image" && readPhoto(node.attrs.src).src === src) found = { pos, node }; return !found; });
  return found;
}

/** Shows the photos at once from this browser, then swaps in their real addresses when they are up. */
export async function addPhotos(view: EditorView, files: File[], onError: (message: string) => void, at = view.state.selection.from) {
  const { schema } = view.state;
  const added = files.map(file => ({ file, src: URL.createObjectURL(file) }));
  const lines = added.map(({ src }) => schema.nodes.paragraph.create(null, schema.nodes.image.create({ src })));
  const $at = view.state.doc.resolve(at);
  const tr = view.state.tr;
  if ($at.depth && $at.parent.isTextblock) {
    // An empty line becomes the photo; otherwise the photo goes right under the line the cursor is on.
    if (!$at.parent.childCount && $at.parent.type.name === "paragraph") tr.replaceWith($at.before(), $at.after(), lines);
    else tr.insert($at.after(), lines);
  } else tr.insert(at, lines);
  view.dispatch(tr.scrollIntoView());

  // One at a time: large photos decoded together can run a phone out of memory.
  for (const { file, src } of added) {
    try {
      const { blob, size } = await shrink(file);
      const url = await upload(blob);
      if (view.isDestroyed) return;
      const photo = findPhoto(view, src);
      if (photo) view.dispatch(view.state.tr.setNodeMarkup(photo.pos, undefined, { ...photo.node.attrs, src: photoUrl({ ...readPhoto(photo.node.attrs.src), src: url, size }) }).setMeta("addToHistory", false));
    } catch (error) {
      if (view.isDestroyed) return;
      const photo = findPhoto(view, src);
      if (photo) view.dispatch(view.state.tr.delete(photo.pos, photo.pos + photo.node.nodeSize).setMeta("addToHistory", false));
      onError(error instanceof Error && !(error instanceof TypeError) ? error.message : "사진을 올리지 못했습니다. 연결을 확인해 주세요.");
    } finally { setTimeout(() => URL.revokeObjectURL(src), 1000); }
  }
}

export function pickPhotos(ctx: Ctx, onError: (message: string) => void) {
  const input = document.createElement("input");
  input.type = "file"; input.accept = "image/*"; input.multiple = true;
  input.onchange = () => { if (input.files?.length) void addPhotos(ctx.get(editorViewCtx), [...input.files], onError); };
  input.click();
}

/** Text next to a photo would break its line up, so typing there goes on in a new line under it (above it, when the cursor is before the photo). */
function leavePhotoLine(view: EditorView, text = "") {
  const { selection, tr, schema } = view.state;
  if (!(selection instanceof TextSelection) || !selection.empty || !isPhotoLine(selection.$from.parent)) return false;
  const { $from } = selection;
  const at = $from.parentOffset === 0 ? $from.before() : $from.after();
  tr.insert(at, schema.nodes.paragraph.create(null, text ? schema.text(text) : null));
  view.dispatch(tr.setSelection(TextSelection.create(tr.doc, at + 1 + text.length)).scrollIntoView());
  return true;
}

export const photoFiles = (onError: (message: string) => void) => $prose(() => new Plugin({
  props: {
    // Before the letter (or the first Korean jamo) goes in, so typing it is never interrupted.
    handleKeyDown: (view, event) => { if (!event.ctrlKey && !event.metaKey && !event.altKey && (event.key.length === 1 || event.key === "Process" || event.key === "Unidentified")) leavePhotoLine(view); return false; },
    handleTextInput: (view, _from, _to, text) => leavePhotoLine(view, text),
    handlePaste: (view, event) => {
      const files = [...event.clipboardData?.files ?? []].filter(file => file.type.startsWith("image/"));
      // Copying from Word or a web page brings both text and a picture of it: keep the text.
      if (!files.length || event.clipboardData?.getData("text/plain").trim()) return false;
      void addPhotos(view, files, onError);
      return true;
    },
    handleDrop: (view, event) => {
      const files = [...event.dataTransfer?.files ?? []].filter(file => file.type.startsWith("image/"));
      if (!files.length) return false;
      event.preventDefault();
      void addPhotos(view, files, onError, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos);
      return true;
    },
  },
}));

/** Draws photo rows and the site's `> [!NOTE]` boxes the way the published page does. */
export const postLook = $prose(() => new Plugin({
  props: {
    decorations: state => {
      const decorations: Decoration[] = [];
      state.doc.descendants((node, pos) => {
        if (isPhotoLine(node)) decorations.push(Decoration.node(pos, pos + node.nodeSize, { class: photoCount(node) > 1 ? "photo-line photo-row" : "photo-line" }));
        const marker = node.type.name === "blockquote" && node.firstChild?.type.name === "paragraph" ? /^\[!([A-Z]+)\]\s*$/.exec(node.firstChild.textContent)?.[1] : undefined;
        if (marker && CALLOUT_LABELS[marker]) {
          decorations.push(Decoration.node(pos, pos + node.nodeSize, { class: `study-callout study-callout-${marker.toLowerCase()}` }));
          decorations.push(Decoration.node(pos + 1, pos + 1 + node.firstChild!.nodeSize, { class: "callout-marker", "data-label": CALLOUT_LABELS[marker] }));
        }
        return !node.isTextblock;
      });
      return DecorationSet.create(state.doc, decorations);
    },
  },
}));

const ALIGN_NAMES: Record<PhotoAlign, string> = { left: "왼쪽", center: "가운데", right: "오른쪽" };

export const photoView = $view(imageSchema.node, () => (initial, view, getPos) => {
  let node = initial;
  const dom = document.createElement("span");
  dom.className = "photo"; dom.contentEditable = "false";
  const frame = document.createElement("span"); frame.className = "photo-frame";
  const image = document.createElement("img"); image.draggable = false;
  const handle = document.createElement("span"); handle.className = "photo-resize"; handle.title = "끌어서 크기 조절";
  const tools = document.createElement("span"); tools.className = "photo-tools"; tools.setAttribute("role", "toolbar"); tools.setAttribute("aria-label", "사진 편집");
  const caption = document.createElement("input"); caption.className = "photo-caption"; caption.placeholder = "사진 설명을 적어 보세요"; caption.setAttribute("aria-label", "사진 설명"); caption.maxLength = 200;
  frame.append(image, handle, tools); dom.append(frame, caption);

  const change = (attrs: object) => {
    const pos = getPos();
    if (pos === undefined) return;
    const tr = view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs });
    view.dispatch(view.state.selection instanceof NodeSelection ? tr.setSelection(NodeSelection.create(tr.doc, pos)) : tr);
  };
  const changePhoto = (options: Partial<Photo>) => change({ src: photoUrl({ ...readPhoto(node.attrs.src), ...options }) });

  /** The line this photo stands on, and the photo line above it when there is room for one more. */
  const place = () => {
    const pos = getPos()!;
    const $pos = view.state.doc.resolve(pos);
    const line = $pos.parent, container = $pos.node(-1), index = $pos.index(-1);
    const above = index > 0 ? container.child(index - 1) : undefined;
    return { pos, line, start: $pos.before(), end: $pos.after(), above: isPhotoLine(above) && photoCount(above) < PHOTOS_PER_ROW ? above : undefined };
  };
  const joinAbove = () => {
    const { pos, line, start, end, above } = place();
    if (!above) return;
    const tr = photoCount(line) > 1 ? view.state.tr.delete(pos, pos + node.nodeSize) : view.state.tr.delete(start, end);
    tr.insert(start - 1, node);
    view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, start - 1)));
  };
  const leaveRow = () => {
    const { pos, line, end } = place();
    if (photoCount(line) < 2) return;
    const tr = view.state.tr.insert(end, line.type.create(null, node)).delete(pos, pos + node.nodeSize);
    view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, end - node.nodeSize + 1)));
  };
  const button = (label: string, run: () => void) => {
    const element = document.createElement("button");
    element.type = "button"; element.textContent = label;
    element.onmousedown = event => event.preventDefault();
    element.onclick = run;
    tools.append(element);
    return element;
  };
  const aligns = (Object.keys(ALIGN_NAMES) as PhotoAlign[]).map(align => ({ align, element: button(ALIGN_NAMES[align], () => changePhoto({ align })) }));
  const widths = [40, 70, 100].map(width => ({ width, element: button(`${width}%`, () => changePhoto({ width })) }));
  const join = button("윗사진과 나란히", joinAbove);
  const leave = button("따로 놓기", leaveRow);
  button("삭제", () => { const pos = getPos(); if (pos !== undefined) { view.dispatch(view.state.tr.delete(pos, pos + node.nodeSize)); view.focus(); } });

  const showTools = () => {
    const { line, above } = place();
    const inRow = photoCount(line) > 1;
    for (const { element } of [...aligns, ...widths]) element.hidden = inRow;
    join.hidden = !above; leave.hidden = !inRow;
  };
  const draw = () => {
    const photo = readPhoto(node.attrs.src);
    if (image.getAttribute("src") !== photo.src) image.src = photo.src;
    image.alt = node.attrs.alt;
    if (photo.size) { image.width = photo.size[0]; image.height = photo.size[1]; }
    dom.style.setProperty("--photo-width", `${photo.width}%`);
    dom.dataset.align = photo.align;
    dom.classList.toggle("uploading", photo.src.startsWith("blob:"));
    if (document.activeElement !== caption) caption.value = node.attrs.title;
    dom.classList.toggle("captioned", Boolean(node.attrs.title));
    for (const { align, element } of aligns) element.setAttribute("aria-pressed", String(align === photo.align));
    for (const { width, element } of widths) element.setAttribute("aria-pressed", String(width === photo.width));
  };

  handle.onpointerdown = event => {
    event.preventDefault(); event.stopPropagation();
    handle.setPointerCapture(event.pointerId);
    const box = frame.getBoundingClientRect(), full = dom.parentElement!.clientWidth, align = readPhoto(node.attrs.src).align;
    let width = readPhoto(node.attrs.src).width;
    handle.onpointermove = move => {
      // A centred photo grows on both sides, so the pointer covers half the change.
      const delta = (move.clientX - event.clientX) * (align === "center" ? 2 : align === "right" ? -1 : 1);
      width = Math.round(Math.min(100, Math.max(20, (box.width + delta) / full * 100)));
      dom.style.setProperty("--photo-width", `${width}%`);
    };
    handle.onpointerup = handle.onpointercancel = () => { handle.onpointermove = handle.onpointerup = handle.onpointercancel = null; changePhoto({ width }); };
  };
  caption.onchange = () => change({ title: caption.value.trim() });
  caption.onkeydown = event => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    caption.blur();
    // Enter goes on writing under the photo.
    const { end } = place();
    const tr = view.state.tr;
    if (end >= tr.doc.content.size) tr.insert(end, view.state.schema.nodes.paragraph.create());
    view.dispatch(tr.setSelection(TextSelection.near(tr.doc.resolve(end + 1))).scrollIntoView());
    view.focus();
  };
  draw();
  return {
    dom,
    update: next => { if (next.type !== node.type) return false; node = next; draw(); if (dom.classList.contains("selected")) showTools(); return true; },
    selectNode: () => { dom.classList.add("selected"); showTools(); },
    deselectNode: () => dom.classList.remove("selected"),
    stopEvent: event => event.target === caption || tools.contains(event.target as HTMLElement) || event.target === handle,
    ignoreMutation: () => true,
  };
});
