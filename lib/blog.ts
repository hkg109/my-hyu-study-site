import { visit } from "unist-util-visit";
import type { Image, Paragraph, PhrasingContent, Root } from "mdast";

// Blog posts: types and rules shared by the pages, the admin API and the editor. No server-only imports here.

export interface PostDraft { title: string; summary: string; tags: string[]; body: string }
export interface PostMeta { slug: string; title: string; summary: string; tags: string[]; cover?: string; publishedAt: string }

export const EMPTY_DRAFT: PostDraft = { title: "", summary: "", tags: [], body: "" };
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
export const validPostSlug = (slug: unknown): slug is string => typeof slug === "string" && slug.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);

/** The address offered when a post is first published: the title's English words, or the date when it has none. */
export function suggestSlug(title: string, now = new Date()) {
  const words = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
  return words.length >= 3 ? words : `post-${now.toISOString().slice(0, 16).replace(/\D/g, "")}`;
}

export function parseTags(text: string) {
  return [...new Set(text.split(",").map(tag => tag.trim().replace(/^#+/, "").trim()).filter(Boolean))];
}

/** Checks a draft sent by the browser. Returns the cleaned draft or what is wrong with it. */
export function readDraft(value: unknown): PostDraft | { error: string } {
  const input = (value ?? {}) as Record<string, unknown>;
  if (typeof input.title !== "string" || typeof input.summary !== "string" || typeof input.body !== "string" || !Array.isArray(input.tags) || !input.tags.every(tag => typeof tag === "string")) return { error: "글 형식이 올바르지 않습니다." };
  if (input.title.length > 120) return { error: "제목은 120자 이하여야 합니다." };
  if (input.summary.length > 300) return { error: "요약은 300자 이하여야 합니다." };
  if (input.tags.length > 10 || input.tags.some(tag => tag.length > 30)) return { error: "태그는 10개까지, 하나에 30자까지 쓸 수 있습니다." };
  if (input.body.length > 500_000) return { error: "글이 너무 깁니다." };
  return { title: input.title, summary: input.summary, tags: input.tags, body: input.body };
}

// ---------------------------------------------------------------------
// Photos. Size and place live in the picture address after "#", which browsers ignore, so the markdown stays
// ordinary: ![](https://…/a.webp#w=60&align=left&size=1600x900 "설명"). Photos in one paragraph stand side by side.
// ---------------------------------------------------------------------

export type PhotoAlign = "left" | "center" | "right";
export interface Photo { src: string; width: number; align: PhotoAlign; size?: [number, number] }
export const PHOTOS_PER_ROW = 3;

export function readPhoto(url: string): Photo {
  const [src, hash = ""] = url.split("#", 2);
  const options = new URLSearchParams(hash);
  const width = Number(options.get("w"));
  const align = options.get("align");
  const size = /^(\d{1,5})x(\d{1,5})$/.exec(options.get("size") ?? "");
  return {
    src, width: width >= 20 && width <= 100 ? Math.round(width) : 100, align: align === "left" || align === "right" ? align : "center",
    ...(size && { size: [Number(size[1]), Number(size[2])] }),
  };
}

export function photoUrl({ src, width, align, size }: Photo) {
  const options = [width < 100 && `w=${width}`, align !== "center" && `align=${align}`, size && `size=${size.join("x")}`].filter(Boolean);
  return options.length ? `${src}#${options.join("&")}` : src;
}

/** Text to save: a photo that is still uploading only exists in this browser, so it is left out until it has its address. */
export const withoutPendingPhotos = (markdown: string) => markdown.replace(/!\[[^\]]*\]\(blob:[^)]*\)/g, "");

const photosOf = (node: Paragraph) => {
  const images = node.children.filter((child): child is Image => child.type === "image");
  return images.length && node.children.every(child => child.type === "image" || child.type === "break" || (child.type === "text" && !child.value.trim())) ? images : [];
};

export function remarkPhotos() {
  return (tree: Root) => {
    visit(tree, "paragraph", node => {
      const images = photosOf(node);
      if (!images.length) return;
      const row = images.length > 1;
      const figures = images.map(image => {
        const photo = readPhoto(image.url);
        const caption = image.title?.trim();
        const picture: Image = { type: "image", url: photo.src, alt: image.alt || "", data: { hProperties: { loading: "lazy", decoding: "async", ...(photo.size && { width: photo.size[0], height: photo.size[1] }) } } };
        const children: PhrasingContent[] = [picture, ...(caption ? [{ type: "emphasis", children: [{ type: "text", value: caption }], data: { hName: "figcaption" } } as PhrasingContent] : [])];
        return { children, properties: { className: ["post-photo", `align-${photo.align}`], ...(!row && photo.width < 100 && { style: `width:${photo.width}%` }) } };
      });
      if (!row) { node.children = figures[0].children; node.data = { hName: "figure", hProperties: figures[0].properties }; return; }
      node.children = figures.map(figure => ({ type: "emphasis", children: figure.children, data: { hName: "figure", hProperties: figure.properties } }) as PhrasingContent);
      node.data = { hName: "div", hProperties: { className: ["post-photo-row"] } };
    });
  };
}

/** The first photo of a post stands for it in the list. */
export function coverOf(body: string) {
  const url = /!\[[^\]]*\]\(\s*<?(https?:\/\/[^\s)>]+)/.exec(body)?.[1];
  return url && readPhoto(url).src;
}

export const postDate = (iso: string) => new Intl.DateTimeFormat("ko-KR", { dateStyle: "long", timeZone: "Asia/Seoul" }).format(new Date(iso));

