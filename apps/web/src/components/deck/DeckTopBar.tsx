import { Show, type Component } from "solid-js";
import {
  Check,
  ChevronDown,
  Download,
  Eye,
  FileDown,
  Menu,
  Pencil,
  Play,
  Presentation,
  Printer,
  Save,
} from "lucide-solid";
import type { DeckSaveStatus } from "../../hooks/useDeckSession";
import type { ViewMode } from "../../types";
import { Button, IconButton, MenuItem, MenuSeparator, Popover, Spinner } from "@inkpage/ui";
import { formatRelativeTime } from "@inkpage/core";

export interface DeckTopBarProps {
  title: string;
  slideCount: number;
  onTitle: (title: string) => void;
  onTitleBlur: () => void;
  saveStatus: DeckSaveStatus;
  lastSavedAt: number | null;
  viewMode: ViewMode;
  onViewMode: (mode: ViewMode) => void;
  onPresent: () => void;
  onSave: () => void;
  onExport: () => void;
  onPrint: () => void;
  exporting: boolean;
  onMenu: () => void;
}

export const DeckTopBar: Component<DeckTopBarProps> = props => {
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
    <header class="editor-topbar deck-topbar">
      <div class="editor-topbar__left">
        <IconButton label="打开导航" class="editor-menu" onClick={props.onMenu}>
          <Menu size={18} />
        </IconButton>
        <span class="editor-file-icon deck-file-icon">
          <Presentation size={16} />
        </span>
        <div class="editor-title-wrap">
          <input
            class="editor-title"
            value={props.title}
            aria-label="演示标题"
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
            {statusText()} · {props.slideCount} 页
          </span>
        </div>
        <span class="deck-preview-badge" title="PowerPoint 演示功能处于预览阶段">
          预览版
        </span>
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
        <Button
          variant="ghost"
          size="sm"
          icon={<Play size={14} />}
          onClick={props.onPresent}
          class="deck-present-btn"
        >
          放映
        </Button>
        <Button variant="ghost" size="sm" icon={<Save size={14} />} onClick={props.onSave}>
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
                label="PowerPoint 演示 (.pptx)"
                hint="⌘⇧S"
                onClick={() => {
                  close();
                  props.onExport();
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
