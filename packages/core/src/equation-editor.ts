import { mergeAttributes, Node, type Editor, type NodeViewRenderer } from "@tiptap/core";
import katex from "katex";

/**
 * Equation nodes for the editor.
 *
 * The node only stores the LaTeX source (`data-latex`); KaTeX renders it in a
 * node view and the saved HTML stays small. Double-clicking a formula emits
 * {@link EQUATION_EDIT_EVENT} so the workspace can open the formula dialog
 * without the extension depending on Solid.
 */

export const EQUATION_EDIT_EVENT = "ink:equation-edit";

export interface EquationEditRequest {
  latex: string;
  display: boolean;
  /** Document position of the node; null when it could not be resolved. */
  pos: number | null;
}

/** Renders LaTeX into `target` with KaTeX, falling back to the raw source. */
export function renderEquation(target: HTMLElement, latex: string, display: boolean) {
  target.textContent = "";
  const source = latex.trim();
  if (!source) {
    target.dataset.state = "empty";
    target.textContent = "空公式";
    return;
  }
  try {
    katex.render(source, target, {
      displayMode: display,
      throwOnError: true,
      strict: "ignore",
      output: "html",
      trust: false,
    });
    target.dataset.state = "ok";
  } catch {
    target.dataset.state = "error";
    target.textContent = source;
  }
}

function equationNodeView(display: boolean): NodeViewRenderer {
  return ({ node, getPos, editor }) => {
    const dom = document.createElement(display ? "div" : "span");
    dom.className = display ? "ink-equation ink-equation--block" : "ink-equation";
    dom.dataset.inkEquation = display ? "block" : "inline";
    dom.contentEditable = "false";
    dom.title = equationLabel(node.attrs.latex as string, display);
    dom.setAttribute("aria-label", equationLabel(node.attrs.latex as string, display));

    const surface = document.createElement(display ? "div" : "span");
    surface.className = "ink-equation__body";
    dom.appendChild(surface);
    renderEquation(surface, node.attrs.latex as string, display);

    const requestEdit = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
      const position = typeof getPos === "function" ? getPos() : null;
      const detail: EquationEditRequest = {
        latex: (node.attrs.latex as string) || "",
        display,
        pos: typeof position === "number" ? position : null,
      };
      dom.dispatchEvent(new CustomEvent<EquationEditRequest>(EQUATION_EDIT_EVENT, { bubbles: true, detail }));
    };

    dom.addEventListener("dblclick", requestEdit);

    return {
      dom,
      update: updated => {
        if (updated.type !== node.type) return false;
        if (updated.attrs.latex === node.attrs.latex) return true;
        node = updated;
        renderEquation(surface, (updated.attrs.latex as string) || "", display);
        dom.title = equationLabel((updated.attrs.latex as string) || "", display);
        dom.setAttribute("aria-label", dom.title);
        return true;
      },
      ignoreMutation: () => true,
      destroy: () => dom.removeEventListener("dblclick", requestEdit),
    };
  };
}

const latexAttribute = {
  latex: {
    default: "",
    parseHTML: (element: HTMLElement) => element.getAttribute("data-latex") || "",
    renderHTML: (attributes: Record<string, unknown>) =>
      attributes.latex ? { "data-latex": String(attributes.latex) } : {},
  },
};

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    inkEquation: {
      /** Inserts an inline or display equation at the cursor. */
      insertEquation: (options: { latex: string; display?: boolean }) => ReturnType;
    };
  }
}

export const EquationInline = Node.create({
  name: "inkEquation",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return latexAttribute;
  },

  parseHTML() {
    return [{ tag: "span[data-ink-equation]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-ink-equation": "inline",
        class: "ink-equation",
        contenteditable: "false",
      }),
    ];
  },

  addNodeView() {
    return equationNodeView(false);
  },

  addCommands() {
    return {
      insertEquation:
        (options: { latex: string; display?: boolean }) =>
        ({ chain }) => {
          const latex = (options.latex || "").trim();
          if (!latex) return false;
          if (options.display) {
            return chain()
              .insertContent([{ type: "inkEquationBlock", attrs: { latex } }, { type: "paragraph" }])
              .run();
          }
          return chain().insertContent({ type: "inkEquation", attrs: { latex } }).run();
        },
    };
  },
});

export const EquationBlock = Node.create({
  name: "inkEquationBlock",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return latexAttribute;
  },

  parseHTML() {
    return [{ tag: "div[data-ink-equation]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-ink-equation": "block",
        class: "ink-equation ink-equation--block",
        contenteditable: "false",
      }),
    ];
  },

  addNodeView() {
    return equationNodeView(true);
  },
});

export interface EquationSelection {
  latex: string;
  display: boolean;
  pos: number;
}

/** Finds the equation the current selection points at, if any. */
export function selectedEquation(editor: Editor): EquationSelection | null {
  const { selection } = editor.state;
  const selected = editor.state.doc.nodeAt(selection.from);
  if (selected && (selected.type.name === "inkEquation" || selected.type.name === "inkEquationBlock")) {
    return {
      latex: (selected.attrs.latex as string) || "",
      display: selected.type.name === "inkEquationBlock",
      pos: selection.from,
    };
  }
  const after = selection.$from.nodeAfter;
  if (after && (after.type.name === "inkEquation" || after.type.name === "inkEquationBlock")) {
    return {
      latex: (after.attrs.latex as string) || "",
      display: after.type.name === "inkEquationBlock",
      pos: selection.from,
    };
  }
  return null;
}

/** Text used for tooltips and accessibility labels. */
export function equationLabel(latex: string, display: boolean) {
  const trimmed = latex.replace(/\s+/g, " ").trim();
  if (!trimmed) return "空公式";
  const prefix = display ? "公式（独立）" : "公式";
  return `${prefix}：${trimmed.length > 40 ? `${trimmed.slice(0, 40)}…` : trimmed}`;
}
