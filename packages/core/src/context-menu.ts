import type { Editor } from "@tiptap/core";
import type { EditorUiState } from "./editor-actions";
import {
  clearFormatting,
  insertHorizontalRule,
  insertPageBreak,
  insertTableOfContents,
  insertToday,
  removeEquation,
  tableCommand,
} from "./editor-actions";
import { HIGHLIGHT_COLORS } from "./editor";
import { selectedEquation } from "./equation-editor";

export type ContextMenuCommand =
  | "cut"
  | "copy"
  | "paste"
  | "toggleBold"
  | "toggleItalic"
  | "toggleUnderline"
  | "toggleStrike"
  | "toggleHighlight"
  | "clearFormat"
  | "linkOpen"
  | "linkCopy"
  | "linkEdit"
  | "linkRemove"
  | "selectAll"
  | "insertTable"
  | "insertImage"
  | "insertHorizontalRule"
  | "insertPageBreak"
  | "insertToc"
  | "insertDate"
  | "insertEquation"
  | "editEquation"
  | "deleteEquation"
  | "rowBefore"
  | "rowAfter"
  | "deleteRow"
  | "colBefore"
  | "colAfter"
  | "deleteColumn"
  | "mergeCells"
  | "splitCell"
  | "toggleHeader"
  | "deleteTable"
  | "deleteImage";

export interface ContextMenuItem {
  id: ContextMenuCommand;
  label: string;
  hint?: string;
  danger?: boolean;
  disabled?: boolean;
  /** Toggle state for formatting commands. `undefined` for plain actions. */
  active?: boolean;
}

export interface ContextMenuSection {
  key: "clipboard" | "link" | "image" | "equation" | "table" | "format" | "insert" | "select";
  label?: string;
  items: ContextMenuItem[];
}

type TableCommand = Parameters<typeof tableCommand>[1];

const TABLE_COMMANDS: Partial<Record<ContextMenuCommand, TableCommand>> = {
  rowBefore: "addRowBefore",
  rowAfter: "addRowAfter",
  deleteRow: "deleteRow",
  colBefore: "addColumnBefore",
  colAfter: "addColumnAfter",
  deleteColumn: "deleteColumn",
  mergeCells: "mergeCells",
  splitCell: "splitCell",
  toggleHeader: "toggleHeaderRow",
  deleteTable: "deleteTable",
};

const isApple = (() => {
  if (typeof navigator === "undefined") return false;
  const platform = navigator.platform || "";
  return /mac|iphone|ipad|ipod/i.test(platform) || /mac os x/i.test(navigator.userAgent);
})();

/** Platform-aware modifier label used by menu shortcuts. */
export const MOD_KEY = isApple ? "⌘" : "Ctrl";

export function buildContextMenu(editor: Editor, state: EditorUiState): ContextMenuSection[] {
  const hasSelection = state.selectedText.length > 0;
  const sections: ContextMenuSection[] = [
    {
      key: "clipboard",
      items: [
        { id: "cut", label: "剪切", hint: `${MOD_KEY}+X`, disabled: !hasSelection },
        { id: "copy", label: "复制", hint: `${MOD_KEY}+C`, disabled: !hasSelection },
        { id: "paste", label: "粘贴", hint: `${MOD_KEY}+V` },
      ],
    },
  ];

  if (state.link) {
    sections.push({
      key: "link",
      label: "链接",
      items: [
        { id: "linkOpen", label: "打开链接" },
        { id: "linkCopy", label: "复制链接地址" },
        { id: "linkEdit", label: "编辑链接" },
        { id: "linkRemove", label: "移除链接", danger: true },
      ],
    });
  }

  if (editor.isActive("image")) {
    sections.push({
      key: "image",
      label: "图片",
      items: [{ id: "deleteImage", label: "删除图片", danger: true }],
    });
  }

  if (state.inEquation) {
    sections.push({
      key: "equation",
      label: "公式",
      items: [
        { id: "editEquation", label: "编辑公式" },
        { id: "deleteEquation", label: "删除公式", danger: true },
      ],
    });
  }

  if (state.inTable) {
    sections.push({
      key: "table",
      label: "表格",
      items: [
        { id: "rowBefore", label: "上方插入行" },
        { id: "rowAfter", label: "下方插入行" },
        { id: "deleteRow", label: "删除当前行" },
        { id: "colBefore", label: "左侧插入列" },
        { id: "colAfter", label: "右侧插入列" },
        { id: "deleteColumn", label: "删除当前列" },
        { id: "mergeCells", label: "合并单元格", disabled: !editor.can().mergeCells() },
        { id: "splitCell", label: "拆分单元格", disabled: !editor.can().splitCell() },
        { id: "toggleHeader", label: "切换表头行", active: editor.isActive("tableHeader") },
        { id: "deleteTable", label: "删除表格", danger: true },
      ],
    });
  }

  if (hasSelection) {
    sections.push({
      key: "format",
      label: "格式",
      items: [
        { id: "toggleBold", label: "加粗", hint: `${MOD_KEY}+B`, active: state.bold },
        { id: "toggleItalic", label: "斜体", hint: `${MOD_KEY}+I`, active: state.italic },
        { id: "toggleUnderline", label: "下划线", hint: `${MOD_KEY}+U`, active: state.underline },
        { id: "toggleStrike", label: "删除线", active: state.strike },
        { id: "toggleHighlight", label: "高亮", active: Boolean(state.highlight) },
        { id: "clearFormat", label: "清除格式" },
      ],
    });
  }

  if (!state.inTable) {
    sections.push({
      key: "insert",
      label: "插入",
      items: [
        { id: "insertTable", label: "插入表格" },
        { id: "insertImage", label: "插入图片" },
        { id: "insertHorizontalRule", label: "分隔线" },
        { id: "insertPageBreak", label: "分页符" },
        { id: "insertToc", label: "目录" },
        { id: "insertDate", label: "插入日期" },
        { id: "insertEquation", label: "公式" },
      ],
    });
  }

  sections.push({
    key: "select",
    items: [{ id: "selectAll", label: "全选", hint: `${MOD_KEY}+A` }],
  });

  return sections;
}

export interface ContextMenuHandlers {
  requestImage: () => void;
  editLink: () => void;
  requestEquation: () => void;
  editEquation: () => void;
  notifyError: (title: string, detail?: string) => void;
}

export async function runContextMenuCommand(
  editor: Editor,
  state: EditorUiState,
  command: ContextMenuCommand,
  handlers: ContextMenuHandlers,
): Promise<void> {
  const table = TABLE_COMMANDS[command];
  if (table) {
    tableCommand(editor, table);
    return;
  }

  switch (command) {
    case "cut": {
      if (!(await cutSelection(editor))) {
        handlers.notifyError("无法剪切", `浏览器限制了剪贴板访问，请使用 ${MOD_KEY}+X。`);
      }
      return;
    }
    case "copy": {
      if (!(await copySelection(editor))) {
        handlers.notifyError("无法复制", `浏览器限制了剪贴板访问，请使用 ${MOD_KEY}+C。`);
      }
      return;
    }
    case "paste": {
      if (!(await pasteIntoEditor(editor))) {
        handlers.notifyError("无法读取剪贴板", `请在编辑器内使用 ${MOD_KEY}+V 粘贴。`);
      }
      return;
    }
    case "toggleBold":
      editor.chain().focus().toggleBold().run();
      return;
    case "toggleItalic":
      editor.chain().focus().toggleItalic().run();
      return;
    case "toggleUnderline":
      editor.chain().focus().toggleUnderline().run();
      return;
    case "toggleStrike":
      editor.chain().focus().toggleStrike().run();
      return;
    case "toggleHighlight":
      editor.chain().focus().toggleHighlight({ color: HIGHLIGHT_COLORS[0] }).run();
      return;
    case "clearFormat":
      clearFormatting(editor);
      return;
    case "linkOpen": {
      const href = safeHref(state.link);
      if (!href) {
        handlers.notifyError("无法打开链接", "链接地址为空或格式不受支持。");
        return;
      }
      window.open(href, "_blank", "noopener,noreferrer");
      return;
    }
    case "linkCopy": {
      const href = safeHref(state.link);
      if (!href) {
        handlers.notifyError("无法复制链接", "链接地址为空或格式不受支持。");
        return;
      }
      if (!(await writeTextToClipboard(href))) {
        handlers.notifyError("无法复制链接", "浏览器限制了剪贴板访问。");
      }
      return;
    }
    case "linkEdit":
      handlers.editLink();
      return;
    case "linkRemove":
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    case "selectAll":
      editor.chain().focus().selectAll().run();
      return;
    case "insertImage":
      handlers.requestImage();
      return;
    case "insertHorizontalRule":
      insertHorizontalRule(editor);
      return;
    case "insertPageBreak":
      insertPageBreak(editor);
      return;
    case "insertToc":
      insertTableOfContents(editor);
      return;
    case "insertDate":
      insertToday(editor);
      return;
    case "insertEquation":
      handlers.requestEquation();
      return;
    case "editEquation":
      handlers.editEquation();
      return;
    case "deleteEquation": {
      const equation = selectedEquation(editor);
      if (equation) removeEquation(editor, equation);
      return;
    }
    case "deleteImage":
      if (editor.isActive("image")) editor.chain().focus().deleteSelection().run();
      return;
    case "insertTable":
      // The size grid in EditorContextMenu owns this command.
      return;
  }
}

/** Only allow link targets that are safe to open from the editor. */
export function safeHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (!value) return null;
  if (value.startsWith("#") || value.startsWith("/")) return value;
  if (/^(https?:|mailto:|tel:)/i.test(value)) return value;
  return null;
}

async function copySelection(editor: Editor): Promise<boolean> {
  const { from, to } = editor.state.selection;
  if (from === to) return false;
  const text = editor.state.doc.textBetween(from, to, "\n");
  editor.commands.focus();
  try {
    if (document.execCommand("copy")) return true;
  } catch {
    // Fall through to the async clipboard.
  }
  if (!text) return false;
  return writeTextToClipboard(text);
}

async function cutSelection(editor: Editor): Promise<boolean> {
  const { from, to } = editor.state.selection;
  if (from === to) return false;
  editor.commands.focus();
  try {
    if (document.execCommand("cut")) return true;
  } catch {
    // Fall back to copy + delete below.
  }
  if (!(await copySelection(editor))) return false;
  editor.chain().focus().deleteSelection().run();
  return true;
}

async function pasteIntoEditor(editor: Editor): Promise<boolean> {
  const html = await readClipboardHtml();
  if (html) {
    editor.chain().focus().insertContent(html).run();
    return true;
  }
  const text = await readClipboardText();
  if (text === null) return false;
  if (!text) return true;
  editor.chain().focus().insertContent(textToHtml(text)).run();
  return true;
}

async function readClipboardHtml(): Promise<string | null> {
  if (typeof navigator === "undefined" || !navigator.clipboard?.read) return null;
  try {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      if (!item.types.includes("text/html")) continue;
      const blob = await item.getType("text/html");
      const value = await blob.text();
      if (value.trim()) return value;
    }
  } catch {
    // Reading rich clipboard content needs permission; fall back to text.
  }
  return null;
}

async function readClipboardText(): Promise<string | null> {
  if (typeof navigator === "undefined" || !navigator.clipboard?.readText) return null;
  try {
    return await navigator.clipboard.readText();
  } catch {
    return null;
  }
}

async function writeTextToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Legacy fallback for browsers without the async clipboard.
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    area.remove();
    return copied;
  }
}

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, char => HTML_ESCAPES[char] ?? char);
}

function textToHtml(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map(line => `<p>${line ? escapeHtml(line) : "<br>"}</p>`)
    .join("");
}
