import type { Editor } from "@tiptap/core";
import { clamp, cssLengthToPt } from "./page";
import type { EquationSelection } from "./equation-editor";

export interface EditorUiState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  code: boolean;
  superscript: boolean;
  subscript: boolean;
  align: "left" | "center" | "right" | "justify" | null;
  heading: number | null;
  paragraphStyle: "p" | "h1" | "h2" | "h3" | "h4" | "blockquote";
  bulletList: boolean;
  orderedList: boolean;
  blockquote: boolean;
  fontFamily: string;
  fontSize: number;
  color: string | null;
  highlight: string | null;
  lineHeight: string;
  indent: number;
  link: string | null;
  canUndo: boolean;
  canRedo: boolean;
  inTable: boolean;
  inEquation: boolean;
  selectedText: string;
}

export function getEditorUiState(editor: Editor): EditorUiState {
  const textStyle = editor.getAttributes("textStyle");
  const block = editor.isActive("heading")
    ? editor.getAttributes("heading")
    : editor.getAttributes("paragraph");
  const heading = (["1", "2", "3", "4"] as const)
    .map(Number)
    .find(level => editor.isActive("heading", { level }));
  const fontSize = Number.isFinite(cssLengthToPt(textStyle.fontSize, 11))
    ? cssLengthToPt(textStyle.fontSize, 11)
    : 11;

  let align: EditorUiState["align"] = null;
  if (editor.isActive({ textAlign: "center" })) align = "center";
  else if (editor.isActive({ textAlign: "right" })) align = "right";
  else if (editor.isActive({ textAlign: "justify" })) align = "justify";
  else if (editor.isActive({ textAlign: "left" })) align = "left";

  const { from, to } = editor.state.selection;
  const selectedText = from === to ? "" : editor.state.doc.textBetween(from, to, " ");

  let paragraphStyle: EditorUiState["paragraphStyle"] = "p";
  if (heading) paragraphStyle = `h${heading}` as EditorUiState["paragraphStyle"];
  else if (editor.isActive("blockquote")) paragraphStyle = "blockquote";

  return {
    bold: editor.isActive("bold"),
    italic: editor.isActive("italic"),
    underline: editor.isActive("underline"),
    strike: editor.isActive("strike"),
    code: editor.isActive("code"),
    superscript: editor.isActive("superscript"),
    subscript: editor.isActive("subscript"),
    align,
    heading: heading ?? null,
    paragraphStyle,
    bulletList: editor.isActive("bulletList"),
    orderedList: editor.isActive("orderedList"),
    blockquote: editor.isActive("blockquote"),
    fontFamily: (textStyle.fontFamily || "Aptos").replace(/["']/g, "").split(",")[0].trim(),
    fontSize,
    color: textStyle.color || null,
    highlight: editor.getAttributes("highlight").color || null,
    lineHeight: String(block.lineHeight || "1.5"),
    indent: Number(block.indent) || 0,
    link: editor.getAttributes("link").href || null,
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
    inTable: editor.isActive("table"),
    inEquation: editor.isActive("inkEquation") || editor.isActive("inkEquationBlock"),
    selectedText,
  };
}

export function applyParagraphStyle(editor: Editor, style: EditorUiState["paragraphStyle"]) {
  if (style === "p") {
    editor.chain().focus().setParagraph().run();
    return;
  }
  if (style === "blockquote") {
    editor.chain().focus().toggleBlockquote().run();
    return;
  }
  const level = Number(style.slice(1));
  editor
    .chain()
    .focus()
    .setHeading({ level: level as 1 | 2 | 3 | 4 })
    .run();
}

export function setFontFamily(editor: Editor, value: string) {
  editor.chain().focus().setFontFamily(value).run();
}

export function setFontSize(editor: Editor, size: number) {
  editor
    .chain()
    .focus()
    .setFontSize(`${clamp(size, 6, 96)}pt`)
    .run();
}

export function adjustFontSize(editor: Editor, delta: number) {
  const current = cssLengthToPt(editor.getAttributes("textStyle").fontSize, 11);
  setFontSize(editor, Math.round((current + delta) * 2) / 2);
}

export function setTextColor(editor: Editor, color: string) {
  editor.chain().focus().setColor(color).run();
}

export function clearTextColor(editor: Editor) {
  editor.chain().focus().unsetColor().run();
}

export function setHighlight(editor: Editor, color: string) {
  editor.chain().focus().setHighlight({ color }).run();
}

export function clearHighlight(editor: Editor) {
  editor.chain().focus().unsetHighlight().run();
}

export function clearFormatting(editor: Editor) {
  editor.chain().focus().unsetAllMarks().clearNodes().run();
}

export function setAlignment(editor: Editor, value: "left" | "center" | "right" | "justify") {
  editor.chain().focus().setTextAlign(value).run();
}

export function setLineHeight(editor: Editor, value: string) {
  editor.chain().focus().setLineSpacing(value).run();
}

export function changeIndent(editor: Editor, delta: number) {
  editor.chain().focus().changeIndent(delta).run();
}

export function insertTable(editor: Editor, rows: number, cols: number) {
  editor
    .chain()
    .focus()
    .insertTable({ rows, cols, withHeaderRow: true })
    .run();
}

export function tableCommand(
  editor: Editor,
  command:
    | "addRowBefore"
    | "addRowAfter"
    | "addColumnBefore"
    | "addColumnAfter"
    | "deleteRow"
    | "deleteColumn"
    | "mergeCells"
    | "splitCell"
    | "toggleHeaderRow"
    | "deleteTable",
) {
  const chain = editor.chain().focus();
  switch (command) {
    case "addRowBefore":
      chain.addRowBefore().run();
      break;
    case "addRowAfter":
      chain.addRowAfter().run();
      break;
    case "addColumnBefore":
      chain.addColumnBefore().run();
      break;
    case "addColumnAfter":
      chain.addColumnAfter().run();
      break;
    case "deleteRow":
      chain.deleteRow().run();
      break;
    case "deleteColumn":
      chain.deleteColumn().run();
      break;
    case "mergeCells":
      chain.mergeCells().run();
      break;
    case "splitCell":
      chain.splitCell().run();
      break;
    case "toggleHeaderRow":
      chain.toggleHeaderRow().run();
      break;
    case "deleteTable":
      chain.deleteTable().run();
      break;
  }
}

export function insertPageBreak(editor: Editor) {
  editor
    .chain()
    .focus()
    .insertContent([{ type: "inkPageBreak" }, { type: "paragraph" }])
    .run();
}

export function insertTableOfContents(editor: Editor) {
  editor
    .chain()
    .focus()
    .insertContent([{ type: "inkToc" }, { type: "paragraph" }])
    .run();
}

export function insertHorizontalRule(editor: Editor) {
  editor.chain().focus().setHorizontalRule().run();
}

export function insertToday(editor: Editor) {
  const text = new Date().toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  editor.chain().focus().insertContent(text).run();
}

export function insertEquation(editor: Editor, options: { latex: string; display?: boolean }) {
  return editor.chain().focus().insertEquation(options).run();
}

export function updateEquation(editor: Editor, selection: EquationSelection, latex: string) {
  const type = selection.display ? "inkEquationBlock" : "inkEquation";
  return editor
    .chain()
    .focus()
    .setNodeSelection(selection.pos)
    .updateAttributes(type, { latex: latex.trim() })
    .run();
}

export function removeEquation(editor: Editor, selection: EquationSelection) {
  return editor.chain().focus().setNodeSelection(selection.pos).deleteSelection().run();
}

export function normalizeLinkHref(raw: string) {
  const value = raw.trim();
  if (!value) return "";
  if (/^(https?:|mailto:|tel:|#|\/)/i.test(value)) return value;
  return `https://${value}`;
}

export function applyLink(
  editor: Editor,
  options: { href: string; text?: string; hasSelection: boolean },
) {
  const href = normalizeLinkHref(options.href);
  if (!href) {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    return;
  }
  if (options.hasSelection) {
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  } else {
    editor
      .chain()
      .focus()
      .insertContent({
        type: "text",
        text: options.text?.trim() || href,
        marks: [{ type: "link", attrs: { href } }],
      })
      .run();
  }
}

export async function insertImageFile(editor: Editor, file: File) {
  if (!file.type.startsWith("image/")) {
    throw new Error("请选择 PNG、JPEG、GIF 或 WebP 图片。");
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error("图片超过 12 MB，请压缩后再插入。");
  }

  const src = await readFileAsDataUrl(file);
  const dimensions = await loadImageDimensions(src);
  const maxWidth = 540;
  const width = Math.max(48, Math.min(dimensions.width || maxWidth, maxWidth));
  const height = dimensions.width
    ? Math.max(36, Math.round(width * (dimensions.height / dimensions.width)))
    : 320;

  editor
    .chain()
    .focus()
    .setImage({
      src,
      alt: file.name.replace(/\.[^.]+$/, ""),
      title: file.name,
      width,
      height,
    })
    .run();
}

export function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("读取图片失败。"));
    reader.readAsDataURL(file);
  });
}

export function loadImageDimensions(src: string) {
  return new Promise<{ width: number; height: number }>(resolve => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => resolve({ width: 0, height: 0 });
    image.src = src;
  });
}
