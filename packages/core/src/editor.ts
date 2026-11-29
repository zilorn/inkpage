import { Extension, Node, mergeAttributes } from "@tiptap/core";
import CharacterCount from "@tiptap/extension-character-count";
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyleKit } from "@tiptap/extension-text-style";
import StarterKit from "@tiptap/starter-kit";
import { search } from "prosemirror-search";
import { Editor } from "@tiptap/core";
import { EquationBlock, EquationInline } from "./equation-editor";

export const FONT_OPTIONS = [
  { label: "Aptos", value: "Aptos" },
  { label: "Calibri", value: "Calibri" },
  { label: "Arial", value: "Arial" },
  { label: "Times New Roman", value: "Times New Roman" },
  { label: "Georgia", value: "Georgia" },
  { label: "Courier New", value: "Courier New" },
  { label: "等线", value: "DengXian" },
  { label: "微软雅黑", value: "Microsoft YaHei" },
  { label: "宋体", value: "SimSun" },
  { label: "黑体", value: "SimHei" },
  { label: "楷体", value: "KaiTi" },
  { label: "仿宋", value: "FangSong" },
];

export const FONT_SIZE_OPTIONS = [9, 10, 10.5, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 32, 36, 42, 48, 56, 64, 72];

export const LINE_SPACING_OPTIONS = [
  { label: "单倍行距", value: "1" },
  { label: "1.15 倍", value: "1.15" },
  { label: "1.5 倍", value: "1.5" },
  { label: "2 倍", value: "2" },
  { label: "2.5 倍", value: "2.5" },
  { label: "3 倍", value: "3" },
];

export const TEXT_COLORS = [
  "#18211c",
  "#4f5b53",
  "#8b8d82",
  "#23664f",
  "#0f766e",
  "#1d4ed8",
  "#7c3aed",
  "#be185d",
  "#b45309",
  "#b91c1c",
  "#ffffff",
];

export const HIGHLIGHT_COLORS = [
  "#fff1a8",
  "#ffd6a5",
  "#ffc9c9",
  "#d8f5d0",
  "#c7f0ea",
  "#dbeafe",
  "#e9d5ff",
  "#f5e6d3",
  "#e8e8e3",
];

const BlockFormatting = Extension.create({
  name: "blockFormatting",

  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading"],
        attributes: {
          indent: {
            default: 0,
            parseHTML: element => {
              const data = Number(element.getAttribute("data-indent"));
              if (Number.isFinite(data) && data > 0) return Math.min(8, Math.round(data));
              const padding = element.style.paddingLeft || "";
              const em = padding.match(/^([\d.]+)em$/);
              if (em) return Math.min(8, Math.round(Number(em[1]) / 2));
              return 0;
            },
            renderHTML: attributes => (attributes.indent ? { "data-indent": String(attributes.indent) } : {}),
          },
          lineHeight: {
            default: null,
            parseHTML: element =>
              element.getAttribute("data-line-height") || element.style.lineHeight?.replace(/\s+/g, "") || null,
            renderHTML: attributes =>
              attributes.lineHeight ? { "data-line-height": String(attributes.lineHeight) } : {},
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setLineSpacing:
        (value: string) =>
        ({ state, dispatch }) => {
          const tr = updateSelectedTextblocks(state, node => ({
            ...node.attrs,
            lineHeight: value,
          }));
          if (!tr) return false;
          if (dispatch) dispatch(tr);
          return true;
        },
      setIndentLevel:
        (level: number) =>
        ({ state, dispatch }) => {
          const next = Math.max(0, Math.min(8, Math.round(level)));
          const tr = updateSelectedTextblocks(state, node => ({ ...node.attrs, indent: next }));
          if (!tr) return false;
          if (dispatch) dispatch(tr);
          return true;
        },
      changeIndent:
        (delta: number) =>
        ({ state, dispatch }) => {
          const tr = updateSelectedTextblocks(state, node => {
            const current = Number(node.attrs.indent) || 0;
            return { ...node.attrs, indent: Math.max(0, Math.min(8, current + delta)) };
          });
          if (!tr) return false;
          if (dispatch) dispatch(tr);
          return true;
        },
    };
  },
});

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    blockFormatting: {
      setLineSpacing: (value: string) => ReturnType;
      setIndentLevel: (level: number) => ReturnType;
      changeIndent: (delta: number) => ReturnType;
    };
  }
}

function updateSelectedTextblocks(
  state: Editor["state"],
  patch: (node: { attrs: Record<string, unknown> }) => Record<string, unknown>,
) {
  const positions = new Set<number>();
  const { from, to, $from } = state.selection;

  if (from === to) {
    for (let depth = $from.depth; depth > 0; depth -= 1) {
      const node = $from.node(depth);
      if (node.isTextblock) {
        positions.add($from.before(depth));
        break;
      }
    }
  } else {
    state.doc.nodesBetween(from, to, (node, position) => {
      if (node.isTextblock) positions.add(position);
    });
  }

  if (positions.size === 0) return null;
  const tr = state.tr;
  positions.forEach(position => {
    const node = tr.doc.nodeAt(position);
    if (!node) return;
    tr.setNodeMarkup(position, undefined, { ...node.attrs, ...patch(node) });
  });
  return tr;
}

const SearchHighlight = Extension.create({
  name: "searchHighlight",
  addProseMirrorPlugins() {
    return [search()];
  },
});

const InkPageBreak = Node.create({
  name: "inkPageBreak",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,
  isolating: true,

  parseHTML() {
    return [{ tag: "div[data-page-break]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-page-break": "true",
        class: "ink-page-break",
        contenteditable: "false",
      }),
      ["span", { class: "ink-page-break__label" }, "分页符"],
    ];
  },
});

const InkTableOfContents = Node.create({
  name: "inkToc",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  parseHTML() {
    return [{ tag: "div[data-ink-toc]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-ink-toc": "true",
        class: "ink-toc",
        contenteditable: "false",
      }),
      ["span", { class: "ink-toc__eyebrow" }, "目录"],
      ["span", { class: "ink-toc__hint" }, "导出时生成 Word 目录域，可在 Word 中一键更新"],
    ];
  },
});

export function buildExtensions() {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4] },
      link: {
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
      },
      undoRedo: { depth: 250 },
      dropcursor: { color: "#23664f", width: 2 },
    }),
    TextStyleKit.configure({
      color: { types: ["textStyle"] },
      backgroundColor: { types: ["textStyle"] },
      fontFamily: { types: ["textStyle"] },
      fontSize: { types: ["textStyle"] },
      lineHeight: false,
    }),
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    Highlight.configure({ multicolor: true }),
    Superscript,
    Subscript,
    Image.configure({
      allowBase64: true,
      HTMLAttributes: { class: "ink-image" },
      resize: { enabled: true, minWidth: 80, minHeight: 60, alwaysPreserveAspectRatio: true },
    }),
    Table.configure({ resizable: true, renderWrapper: true, lastColumnResizable: true, allowTableNodeSelection: true }),
    TableRow,
    TableHeader,
    TableCell,
    Placeholder.configure({
      placeholder: "开始书写。选中文字即可排版，或从“插入”添加表格与图片。",
      showOnlyWhenEditable: true,
      showOnlyCurrent: true,
    }),
    CharacterCount,
    BlockFormatting,
    SearchHighlight,
    EquationInline,
    EquationBlock,
    InkPageBreak,
    InkTableOfContents,
  ];
}

export function createInkEditor(options: {
  element: HTMLElement;
  content: string;
  onUpdate: () => void;
  onSelectionUpdate: () => void;
}) {
  return new Editor({
    element: options.element,
    extensions: buildExtensions(),
    content: options.content,
    autofocus: false,
    editorProps: {
      attributes: {
        class: "tiptap ink-editor",
        spellcheck: "true",
        autocapitalize: "off",
        autocomplete: "off",
      },
    },
    onUpdate: options.onUpdate,
    onSelectionUpdate: options.onSelectionUpdate,
  });
}
