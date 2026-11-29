import { type Component } from "solid-js";
import { Pencil, Trash2 } from "lucide-solid";
import type { Editor } from "@tiptap/core";
import { removeEquation, selectedEquation } from "@inkpage/core";

/**
 * Floating tools for the equation the caret is sitting on. Double-clicking a
 * formula opens the editor too, but the toolbar makes the action discoverable
 * and reachable without a mouse gesture.
 */
export const EquationToolbar: Component<{ editor: Editor; onEdit: () => void }> = props => {
  const remove = () => {
    const equation = selectedEquation(props.editor);
    if (equation) removeEquation(props.editor, equation);
  };

  return (
    <div class="equation-toolbar" role="toolbar" aria-label="公式工具">
      <button type="button" class="equation-tool" title="编辑公式" onClick={props.onEdit}>
        <Pencil size={14} />
        <span>编辑公式</span>
      </button>
      <button
        type="button"
        class="equation-tool"
        data-danger="true"
        title="删除公式"
        onClick={remove}
      >
        <Trash2 size={14} />
        <span>删除公式</span>
      </button>
    </div>
  );
};
