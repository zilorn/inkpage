import { Show, type Component } from "solid-js";
import { Download, Eye, LoaderCircle, Pencil, Printer } from "lucide-solid";
import { Button } from "@inkpage/ui";

export const DeckPreviewToolbar: Component<{
  title: string;
  slideCount: number;
  exporting: boolean;
  onEdit: () => void;
  onPrint: () => void;
  onExport: () => void;
}> = props => (
  <div class="deck-preview-toolbar">
    <div class="deck-preview-toolbar__left">
      <span class="deck-preview-toolbar__icon">
        <Eye size={15} />
      </span>
      <div>
        <strong>演示预览</strong>
        <p>
          <Show when={props.exporting} fallback={<>共 {props.slideCount || "—"} 页 · 所见即所得</>}>
            <LoaderCircle size={11} class="ui-spin" /> 正在生成 .pptx
          </Show>
        </p>
      </div>
    </div>
    <div class="deck-preview-toolbar__right">
      <Button variant="ghost" size="sm" icon={<Pencil size={14} />} onClick={props.onEdit}>
        返回编辑
      </Button>
      <Button variant="secondary" size="sm" icon={<Printer size={14} />} onClick={props.onPrint}>
        打印 / PDF
      </Button>
      <Button
        variant="primary"
        size="sm"
        icon={<Download size={14} />}
        loading={props.exporting}
        onClick={props.onExport}
      >
        导出 .pptx
      </Button>
    </div>
  </div>
);
