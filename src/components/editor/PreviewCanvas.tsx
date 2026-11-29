import { Show, type Component } from "solid-js";
import { AlertTriangle, ArrowLeft, LoaderCircle, RefreshCw } from "lucide-solid";
import type { PreviewSnapshot } from "../../lib/types";
import { useDocxPreview } from "../../hooks/useDocxPreview";
import { Button } from "../ui/Button";

export const PreviewCanvas: Component<{
  snapshot: PreviewSnapshot;
  zoom: number;
  onPages: (pages: number) => void;
  onRendered: () => void;
  onBack: () => void;
}> = props => {
  const preview = useDocxPreview({
    snapshot: () => props.snapshot,
    onPages: props.onPages,
    onRendered: props.onRendered,
  });

  return (
    <div class="preview-wrap">
      <Show when={preview.error()}>
        <div class="preview-error">
          <span class="preview-error__icon">
            <AlertTriangle size={22} />
          </span>
          <h3>预览生成失败</h3>
          <p>{preview.error()}</p>
          <div class="preview-error__actions">
            <Button variant="secondary" size="sm" icon={<ArrowLeft size={14} />} onClick={props.onBack}>
              返回编辑
            </Button>
            <Button variant="primary" size="sm" icon={<RefreshCw size={14} />} onClick={preview.retry}>
              重新生成
            </Button>
          </div>
        </div>
      </Show>

      <div class="preview-stage" data-rendering={preview.rendering() ? "true" : undefined}>
        <div class="preview-zoom" style={{ "--preview-zoom": String(props.zoom) }}>
          <div ref={preview.attachHost} class="preview-pages" />
        </div>
        <Show when={preview.rendering()}>
          <div class="preview-loading">
            <span class="preview-loading__spinner">
              <LoaderCircle size={20} class="ui-spin" />
            </span>
            <div>
              <strong>正在排版预览</strong>
              <p>按 Word 纸张与边距生成分页，请稍候。</p>
            </div>
          </div>
        </Show>
      </div>
      <div ref={preview.attachStyleHost} class="preview-style-host" aria-hidden="true" />
    </div>
  );
};
