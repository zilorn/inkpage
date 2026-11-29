import { type Component } from "solid-js";
import {
  Eye,
  Focus,
  Minus,
  Moon,
  Pencil,
  Plus,
  Sun,
  ZoomIn,
} from "lucide-solid";
import type { ThemeMode, ViewMode } from "../../../lib/types";
import { RibbonButton, RibbonDivider, RibbonGroup, RibbonTextButton } from "./controls";

export const ViewRibbon: Component<{
  viewMode: ViewMode;
  onViewMode: (mode: ViewMode) => void;
  zoom: number;
  onZoom: (zoom: number) => void;
  onFitWidth: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  focusMode: boolean;
  onToggleFocus: () => void;
}> = props => {
  const zoom = (delta: number) =>
    props.onZoom(Math.max(0.5, Math.min(1.6, Math.round((props.zoom + delta) * 10) / 10)));

  return (
    <>
      <RibbonGroup label="模式">
        <RibbonTextButton
          label="编辑"
          icon={<Pencil size={14} />}
          active={props.viewMode === "edit"}
          onClick={() => props.onViewMode("edit")}
        />
        <RibbonTextButton
          label="预览"
          icon={<Eye size={14} />}
          active={props.viewMode === "preview"}
          onClick={() => props.onViewMode("preview")}
        />
      </RibbonGroup>
      <RibbonDivider />

      <RibbonGroup label="缩放">
        <RibbonButton label="缩小" icon={<Minus size={15} />} onClick={() => zoom(-0.1)} />
        <button type="button" class="ribbon-zoom" onClick={() => props.onZoom(1)}>
          {Math.round(props.zoom * 100)}%
        </button>
        <RibbonButton label="放大" icon={<Plus size={15} />} onClick={() => zoom(0.1)} />
        <RibbonTextButton
          label="适合宽度"
          icon={<ZoomIn size={15} />}
          onClick={props.onFitWidth}
        />
      </RibbonGroup>
      <RibbonDivider />

      <RibbonGroup label="界面">
        <RibbonTextButton
          label={props.focusMode ? "退出专注" : "专注模式"}
          icon={<Focus size={15} />}
          active={props.focusMode}
          onClick={props.onToggleFocus}
        />
        <RibbonTextButton
          label={props.theme === "dark" ? "浅色主题" : "深色主题"}
          icon={props.theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
          onClick={props.onToggleTheme}
        />
      </RibbonGroup>
    </>
  );
};
