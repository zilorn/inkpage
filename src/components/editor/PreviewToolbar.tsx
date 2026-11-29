import { Show, type Component } from "solid-js";
import { Download, Eye, LoaderCircle, Pencil, Printer } from "lucide-solid";
import { Button } from "../ui/Button";

export const PreviewToolbar: Component<{
  title: string;
  pageCount: number;
  rendering: boolean;
  exporting: boolean;
  onEdit: () => void;
  onPrint: () => void;
  onExport: () => void;
}> = props => (
  <div class="preview-toolbar">
    <div class="preview-toolbar__left">
      <span class="preview-toolbar__icon">
        <Eye size={15} />
      </span>
      <div>
        <strong>Word 分页预览</strong>
        <p>
          {props.rendering ? (
            <>
              <LoaderCircle size={11} class="ui-spin" /> 正在生成
            </>
          ) : (
            <>共 {props.pageCount || "—"} 页 · 所见即所得</>
          )}
        </p>
      </div>
    </div>
    <div class="preview-toolbar__right">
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
        导出 .docx
      </Button>
    </div>
  </div>
);
