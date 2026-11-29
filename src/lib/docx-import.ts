import type { ImportResult } from "./types";
import { extractDocxMeta } from "./docx-meta";
import { createDefaultPageSettings } from "./page";

const STYLE_MAP = [
  "p[style-name='Title'] => h1:fresh",
  "p[style-name='Subtitle'] => p.subtitle:fresh",
  "p[style-name='Quote'] => blockquote:fresh",
  "p[style-name='Intense Quote'] => blockquote:fresh",
  "p[style-name='标题'] => h1:fresh",
  "p[style-name='副标题'] => p.subtitle:fresh",
  "p[style-name='引用'] => blockquote:fresh",
  "p[style-name='标题 1'] => h1:fresh",
  "p[style-name='标题 2'] => h2:fresh",
  "p[style-name='标题 3'] => h3:fresh",
  "p[style-name='标题 4'] => h4:fresh",
  "r[style-name='Strong'] => strong",
  "r[style-name='Emphasis'] => em",
];

const SAFE_STYLE_PROPERTIES = new Set([
  "color",
  "background-color",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "text-decoration",
  "text-decoration-line",
  "text-align",
  "line-height",
  "padding-left",
  "margin-left",
]);

export async function importDocxBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  source: "docx" | "doc" = "docx",
  extraMessages: string[] = [],
): Promise<ImportResult> {
  const module = (await import("mammoth")) as unknown as {
    default?: MammothLike;
    convertToHtml?: MammothLike["convertToHtml"];
    images?: MammothLike["images"];
  };
  const mammoth = (module.default ?? module) as MammothLike;
  if (!mammoth || typeof mammoth.convertToHtml !== "function") {
    throw new Error("Word 解析器加载失败，请刷新页面后重试。");
  }

  const [converted, meta] = await Promise.all([
    mammoth.convertToHtml(
      { arrayBuffer: buffer },
      {
        styleMap: STYLE_MAP,
        includeDefaultStyleMap: true,
        ignoreEmptyParagraphs: false,
        convertImage: mammoth.images.imgElement(async image => ({
          src: `data:${image.contentType};base64,${await image.readAsBase64String()}`,
          alt: "文档图片",
        })),
      },
    ),
    extractDocxMeta(buffer, fileName),
  ]);

  const html = sanitizeImportedHtml(converted.value || "<p></p>");
  const messages = [...extraMessages, ...meta.messages];
  const warnings = converted.messages
    .filter(message => message.type === "warning")
    .map(message => message.message)
    .filter(Boolean);
  if (warnings.length > 0) {
    messages.push(
      warnings.length <= 2
        ? `部分 Word 样式已简化：${warnings.join("；")}`
        : `部分 Word 样式已简化（${warnings.length} 项），复杂版式可能与原文件存在差异。`,
    );
  }

  return {
    html,
    title: meta.title || fileName.replace(/\.(docx?|docm)$/i, "") || "导入的文档",
    page: meta.page || createDefaultPageSettings(),
    messages,
    source,
  };
}

export async function importDocxFile(file: File): Promise<ImportResult> {
  const buffer = await file.arrayBuffer();
  return importDocxBuffer(buffer, file.name, "docx");
}

interface MammothImage {
  contentType: string;
  readAsBase64String: () => Promise<string>;
}

interface MammothLike {
  convertToHtml: (
    input: { arrayBuffer: ArrayBuffer },
    options: {
      styleMap?: string | string[];
      includeDefaultStyleMap?: boolean;
      ignoreEmptyParagraphs?: boolean;
      convertImage?: unknown;
    },
  ) => Promise<{ value: string; messages: Array<{ type: string; message: string }> }>;
  images: {
    imgElement: (
      converter: (image: MammothImage) => Promise<Record<string, string>>,
    ) => unknown;
  };
}

export function sanitizeImportedHtml(html: string) {
  const parsed = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const body = parsed.body;

  body
    .querySelectorAll("script,style,iframe,object,embed,form,input,button,textarea,select,meta,link,base")
    .forEach(node => node.remove());

  for (const element of Array.from(body.querySelectorAll("*"))) {
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      const value = attribute.value;
      if (name.startsWith("on") || name === "srcdoc" || name === "formaction") {
        element.removeAttribute(attribute.name);
        continue;
      }
      if (name === "href" || name === "src" || name === "xlink:href") {
        if (/^\s*(javascript|vbscript|data:text\/html)/i.test(value)) {
          element.removeAttribute(attribute.name);
        }
      }
      if (name === "style") {
        const safe = sanitizeStyle(value);
        if (safe) element.setAttribute("style", safe);
        else element.removeAttribute("style");
      }
      if (name === "class" || name === "id") {
        element.removeAttribute(attribute.name);
      }
    }

    if (element.tagName === "IMG") {
      const src = element.getAttribute("src") || "";
      if (!/^(data:image\/|https?:\/\/)/i.test(src)) {
        element.remove();
        continue;
      }
      if (!element.getAttribute("alt")) element.setAttribute("alt", "文档图片");
      element.setAttribute("loading", "lazy");
    }

    if (element.tagName === "A" && !element.getAttribute("href")) {
      element.replaceWith(...Array.from(element.childNodes));
    }
  }

  // Mammoth emits paragraphs with bookmarks as empty anchor targets. Those
  // have no meaning in the editor and can interfere with link selection.
  body.querySelectorAll("a[id]").forEach(anchor => {
    if (!anchor.getAttribute("href")) anchor.replaceWith(...Array.from(anchor.childNodes));
  });

  const cleaned = body.innerHTML.trim();
  return cleaned || "<p></p>";
}

function sanitizeStyle(value: string) {
  if (/url\s*\(|expression\s*\(|@import/i.test(value)) return "";
  const probe = document.createElement("span");
  probe.setAttribute("style", value);
  const declarations: string[] = [];
  for (let index = 0; index < probe.style.length; index += 1) {
    const property = probe.style.item(index);
    if (!SAFE_STYLE_PROPERTIES.has(property)) continue;
    const propertyValue = probe.style.getPropertyValue(property).trim();
    if (!propertyValue) continue;
    declarations.push(`${property}: ${propertyValue}`);
  }
  return declarations.join("; ");
}
