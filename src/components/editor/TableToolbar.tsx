import { type Component } from "solid-js";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Heading,
  Merge,
  Split,
  Trash2,
} from "lucide-solid";
import type { Editor } from "@tiptap/core";
import { tableCommand } from "../../lib/editor-actions";

const ACTIONS = [
  { command: "addRowBefore" as const, label: "上方插入行", icon: ArrowUp },
  { command: "addRowAfter" as const, label: "下方插入行", icon: ArrowDown },
  { command: "addColumnBefore" as const, label: "左侧插入列", icon: ArrowLeft },
  { command: "addColumnAfter" as const, label: "右侧插入列", icon: ArrowRight },
  { command: "mergeCells" as const, label: "合并单元格", icon: Merge },
  { command: "splitCell" as const, label: "拆分单元格", icon: Split },
  { command: "toggleHeaderRow" as const, label: "切换表头", icon: Heading },
  { command: "deleteTable" as const, label: "删除表格", icon: Trash2 },
];

export const TableToolbar: Component<{ editor: Editor }> = props => (
  <div class="table-toolbar" role="toolbar" aria-label="表格工具">
    {ACTIONS.map(action => {
      const Icon = action.icon;
      return (
        <button
          type="button"
          class="table-tool"
          title={action.label}
          aria-label={action.label}
          data-danger={action.command === "deleteTable" ? "true" : undefined}
          onClick={() => tableCommand(props.editor, action.command)}
        >
          <Icon size={14} />
          <span>{action.label.replace("上方插入", "上").replace("下方插入", "下").replace("左侧插入", "左").replace("右侧插入", "右").replace("删除表格", "删表").replace("切换", "")}</span>
        </button>
      );
    })}
  </div>
);
