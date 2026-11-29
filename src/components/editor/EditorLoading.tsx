import { type Component } from "solid-js";
import { FileWarning } from "lucide-solid";
import { Button } from "../ui/Button";

export const EditorLoading: Component<{ label?: string }> = props => (
  <div class="editor-loading">
    <div class="editor-loading__top">
      <span class="skeleton skeleton--title" />
      <span class="skeleton skeleton--pill" />
    </div>
    <div class="editor-loading__page">
      <span class="skeleton skeleton--line skeleton--line-lg" />
      <span class="skeleton skeleton--line" />
      <span class="skeleton skeleton--line" />
      <span class="skeleton skeleton--line skeleton--line-sm" />
      <div class="editor-loading__gap" />
      <span class="skeleton skeleton--line" />
      <span class="skeleton skeleton--line" />
      <span class="skeleton skeleton--line skeleton--line-sm" />
      <p>{props.label || "正在打开文档…"}</p>
    </div>
  </div>
);

export const EditorError: Component<{
  message: string;
  onBack: () => void;
  onRetry: () => void;
}> = props => (
  <div class="editor-error">
    <span class="editor-error__icon">
      <FileWarning size={24} />
    </span>
    <h2>这份文档暂时打不开</h2>
    <p>{props.message}</p>
    <div class="editor-error__actions">
      <Button variant="secondary" onClick={props.onBack}>
        返回工作区
      </Button>
      <Button variant="primary" onClick={props.onRetry}>
        重试
      </Button>
    </div>
  </div>
);
