import { Show, createEffect, createSignal, type Component } from "solid-js";
import { TriangleAlert } from "lucide-solid";
import { Modal } from "./Modal";
import { Button } from "./Button";
import { TextField } from "./Field";

export const ConfirmDialog: Component<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}> = props => (
  <Modal
    open={props.open}
    onClose={props.onClose}
    title={props.title}
    description={props.description}
    size="sm"
    footer={
      <>
        <Button variant="ghost" onClick={props.onClose}>
          {props.cancelLabel || "取消"}
        </Button>
        <Button
          variant={props.danger === false ? "primary" : "danger"}
          loading={props.loading}
          onClick={props.onConfirm}
        >
          {props.confirmLabel || "确认"}
        </Button>
      </>
    }
  >
    <div class="ui-confirm">
      <span class="ui-confirm__icon" data-danger={props.danger === false ? undefined : "true"}>
        <TriangleAlert size={21} />
      </span>
      <p>此操作会立即生效，请确认后继续。</p>
    </div>
  </Modal>
);

export const PromptDialog: Component<{
  open: boolean;
  title: string;
  description?: string;
  label: string;
  placeholder?: string;
  initialValue: string;
  confirmLabel?: string;
  onSave: (value: string) => void;
  onClose: () => void;
}> = props => {
  const [value, setValue] = createSignal(props.initialValue);
  createEffect(() => {
    if (props.open) setValue(props.initialValue);
  });

  const save = () => {
    const trimmed = value().trim();
    if (!trimmed) return;
    props.onSave(trimmed);
  };

  return (
    <Modal
      open={props.open}
      onClose={props.onClose}
      title={props.title}
      description={props.description}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={props.onClose}>
            取消
          </Button>
          <Button variant="primary" disabled={!value().trim()} onClick={save}>
            {props.confirmLabel || "保存"}
          </Button>
        </>
      }
    >
      <TextField
        label={props.label}
        placeholder={props.placeholder}
        value={value()}
        onInput={event => setValue(event.currentTarget.value)}
        onKeyDown={event => {
          if (event.key === "Enter") {
            event.preventDefault();
            save();
          }
        }}
      />
    </Modal>
  );
};
