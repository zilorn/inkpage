import { Show, type Component } from "solid-js";
import { BookOpen, Languages, Minus, Plus, Rows3, ZoomIn } from "lucide-solid";
import type { PageSettings } from "@inkpage/core";
import type { ViewMode } from "../../types";
import type { SaveStatus } from "../../hooks/useDocumentSession";
import { IconButton } from "@inkpage/ui";
import { pageLabel } from "@inkpage/core";

export interface EditorStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  paragraphs: number;
  readingMinutes: number;
}

export const StatusBar: Component<{
  stats: EditorStats;
  page: PageSettings;
  saveStatus: SaveStatus;
  pageCount: number;
  zoom: number;
  viewMode: ViewMode;
  onZoom: (value: number) => void;
  onFitWidth: () => void;
  onOpenStats: () => void;
}> = props => {
  const zoomPercent = () => Math.round(props.zoom * 100);
  const changeZoom = (delta: number) => props.onZoom(Math.max(0.5, Math.min(1.6, props.zoom + delta)));

  return (
    <footer class="editor-statusbar">
      <div class="editor-statusbar__left">
        <button type="button" class="status-item status-item--button" onClick={props.onOpenStats}>
          <BookOpen size={12} />
          {props.stats.words.toLocaleString("zh-CN")} 字
        </button>
        <span class="status-item">{props.stats.characters.toLocaleString("zh-CN")} 字符</span>
        <span class="status-item">
          <Rows3 size={12} />
          {props.stats.paragraphs} 段
        </span>
        <span class="status-item">约 {props.stats.readingMinutes} 分钟</span>
        <Show when={props.saveStatus === "error"}>
          <span class="status-item status-item--error">保存遇到问题</span>
        </Show>
      </div>

      <div class="editor-statusbar__center">
        <span class="status-pill">
          <Show when={props.viewMode === "preview"} fallback={pageLabel(props.page)}>
            共 {props.pageCount || "—"} 页 · Word 分页预览
          </Show>
        </span>
      </div>

      <div class="editor-statusbar__right">
        <span class="status-item status-item--muted">
          <Languages size={12} />
          中文（中国）
        </span>
        <span class="status-divider" />
        <div class="status-zoom">
          <IconButton label="缩小" size="sm" onClick={() => changeZoom(-0.1)}>
            <Minus size={13} />
          </IconButton>
          <button type="button" class="status-zoom__value" onClick={() => props.onZoom(1)}>
            {zoomPercent()}%
          </button>
          <IconButton label="放大" size="sm" onClick={() => changeZoom(0.1)}>
            <Plus size={13} />
          </IconButton>
          <IconButton
            label="适合宽度"
            size="sm"
            onClick={props.onFitWidth}
            class="status-zoom__fit"
          >
            <ZoomIn size={13} />
          </IconButton>
        </div>
      </div>
    </footer>
  );
};
