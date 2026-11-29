import { Show, createEffect, createSignal, type Component } from "solid-js";
import { Link2, Unlink } from "lucide-solid";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { TextField } from "../ui/Field";

export const LinkDialog: Component<{
  open: boolean;
  selectedText: string;
  existingHref: string | null;
  onClose: () => void;
  onApply: (href: string, text: string) => void;
  onRemove: () => void;
}> = props => {
  const [href, setHref] = createSignal("");
  const [text, setText] = createSignal("");

  createEffect(() => {
    if (props.open) {
      setHref(props.existingHref || "");
      setText(props.selectedText || "");
    }
  });

  const apply = () => {
    if (!href().trim()) return;
    props.onApply(href(), text());
  };

  return (
    <Modal
      open={props.open}
      onClose={props.onClose}
      title={props.existingHref ? "编辑链接" : "插入链接"}
      description="链接会写入 Word 文档，导出后仍可点击。"
      size="sm"
      footer={
        <>
          <Show when={props.existingHref}>
            <Button
              variant="ghost"
              icon={<Unlink size={14} />}
              onClick={props.onRemove}
              class="link-dialog__remove"
            >
              移除链接
            </Button>
          </Show>
          <span class="link-dialog__spacer" />
          <Button variant="ghost" onClick={props.onClose}>
            取消
          </Button>
          <Button variant="primary" disabled={!href().trim()} onClick={apply}>
            {props.existingHref ? "更新链接" : "插入链接"}
          </Button>
        </>
      }
    >
      <div class="link-dialog">
        <TextField
          label="链接地址"
          placeholder="https://example.com"
          hint="省略协议时会自动补全 https://"
          value={href()}
          onInput={event => setHref(event.currentTarget.value)}
          onKeyDown={event => {
            if (event.key === "Enter") {
              event.preventDefault();
              apply();
            }
          }}
        />
        <TextField
          label="显示文字"
          placeholder="链接文字"
          value={text()}
          onInput={event => setText(event.currentTarget.value)}
          hint={props.selectedText ? "默认使用当前选中的文字" : "留空时直接显示链接地址"}
        />
        <div class="link-dialog__preview">
          <Link2 size={13} />
          <span>{href() || "https://example.com"}</span>
        </div>
      </div>
    </Modal>
  );
};
