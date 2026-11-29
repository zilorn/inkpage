import { Show, type Component } from "solid-js";
import {
  Check,
  ChevronDown,
  Download,
  Eye,
  FileDown,
  FileText,
  Menu,
  Pencil,
  Printer,
  Redo2,
  Save,
  Search,
  Undo2,
} from "lucide-solid";
import type { SaveStatus } from "../../hooks/useDocumentSession";
import type { ViewMode } from "../../lib/types";
import { Button, IconButton, Spinner } from "../ui/Button";
import { MenuItem, MenuSeparator, Popover } from "../ui/Popover";
import { formatRelativeTime } from "../../lib/utils";

export interface EditorTopBarProps {
  title: string;
  onTitle: (title: string) => void;
  onTitleBlur: () => void;
  saveStatus: SaveStatus;
  lastSavedAt: number | null;
  viewMode: ViewMode;
  onViewMode: (mode: ViewMode) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onFind: () => void;
  onSave: () => void;
  onExportDocx: () => void;
  onExportDoc: () => void;
  onPrint: () => void;
  exporting: boolean;
  onMenu: () => void;
}

export const EditorTopBar: Component<EditorTopBarProps> = props => {
  const statusText = () => {
    switch (props.saveStatus) {
      case "saving":
        return "保存中…";
      case "unsaved":
        return "未保存";
      case "error":
        return "保存失败";
      case "loading":
        return "载入中";
      default:
        return props.lastSavedAt ? `已保存 · ${formatRelativeTime(props.lastSavedAt)}` : "已保存";
    }
  };

  return (
    <header class="editor-topbar">
      <div class="editor-topbar__left">
        <IconButton label="打开导航" class="editor-menu" onClick={props.onMenu}>
          <Menu size={18} />
        </IconButton>
        <span class="editor-file-icon">
          <FileText size={16} />
        </span>
        <div class="editor-title-wrap">
          <input
            class="editor-title"
            value={props.title}
            aria-label="文档标题"
            spellcheck={false}
            onInput={event => props.onTitle(event.currentTarget.value)}
            onBlur={props.onTitleBlur}
            onKeyDown={event => {
              if (event.key === "Enter") {
                event.preventDefault();
                event.currentTarget.blur();
              }
            }}
          />
          <span class="editor-save" data-status={props.saveStatus}>
            <Show when={props.saveStatus === "saving"} fallback={<i />}>
              <Spinner size={11} />
            </Show>
            <Show when={props.saveStatus === "saved"}>
              <Check size={11} />
            </Show>
            {statusText()}
          </span>
        </div>
      </div>

      <div class="editor-topbar__center">
        <div class="editor-mode-switch" role="group" aria-label="视图模式">
          <button
            type="button"
            data-active={props.viewMode === "edit" ? "true" : undefined}
            onClick={() => props.onViewMode("edit")}
          >
            <Pencil size={13} />
            编辑
          </button>
          <button
            type="button"
            data-active={props.viewMode === "preview" ? "true" : undefined}
            onClick={() => props.onViewMode("preview")}
          >
            <Eye size={13} />
            预览
          </button>
        </div>
      </div>

      <div class="editor-topbar__right">
        <div class="editor-topbar__history">
          <IconButton label="撤销 ⌘Z" onClick={props.onUndo} disabled={!props.canUndo}>
            <Undo2 size={16} />
          </IconButton>
          <IconButton label="重做 ⇧⌘Z" onClick={props.onRedo} disabled={!props.canRedo}>
            <Redo2 size={16} />
          </IconButton>
          <IconButton label="查找 ⌘F" onClick={props.onFind}>
            <Search size={16} />
          </IconButton>
        </div>
        <span class="editor-topbar__divider" />
        <Button
          variant="ghost"
          size="sm"
          icon={<Save size={14} />}
          onClick={props.onSave}
        >
          保存
        </Button>
        <Popover
          align="end"
          trigger={open => (
            <Button
              variant="primary"
              size="sm"
              icon={<Download size={14} />}
              loading={props.exporting}
              class={open ? "is-open" : ""}
            >
              导出
              <ChevronDown size={12} />
            </Button>
          )}
        >
          {close => (
            <>
              <MenuItem
                icon={<FileDown size={15} />}
                label="Word 文档 (.docx)"
                hint="⌘⇧S"
                onClick={() => {
                  close();
                  props.onExportDocx();
                }}
              />
              <MenuItem
                icon={<FileText size={15} />}
                label="Word 97–2003 (.doc)"
                hint="兼容"
                onClick={() => {
                  close();
                  props.onExportDoc();
                }}
              />
              <MenuSeparator />
              <MenuItem
                icon={<Printer size={15} />}
                label="打印 / 导出 PDF"
                hint="⌘P"
                onClick={() => {
                  close();
                  props.onPrint();
                }}
              />
            </>
          )}
        </Popover>
      </div>
    </header>
  );
};
