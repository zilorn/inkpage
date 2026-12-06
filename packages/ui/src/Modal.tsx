import {
  Show,
  createEffect,
  onCleanup,
  onMount,
  type Component,
  type JSX,
} from "solid-js";
import { X } from "lucide-solid";
import { IconButton } from "./Button";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: JSX.Element;
  footer?: JSX.Element;
  size?: "sm" | "md" | "lg";
  eyebrow?: string;
}

export const Modal: Component<ModalProps> = props => {
  let panel: HTMLDivElement | undefined;
  const footer = props.footer;
  const hasFooter = footer !== undefined && footer !== null;

  const onKeyDown = (event: KeyboardEvent) => {
    if (!props.open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      props.onClose();
    }
  };

  onMount(() => {
    document.addEventListener("keydown", onKeyDown);
    onCleanup(() => document.removeEventListener("keydown", onKeyDown));
  });

  createEffect(() => {
    if (!props.open) return;
    const timer = window.setTimeout(() => {
      // An explicit marker wins over document order: dialogs that open with a
      // palette of buttons still want their text field focused first.
      const preferred = panel?.querySelector<HTMLElement>("[data-autofocus]");
      const focusable =
        preferred ??
        panel?.querySelector<HTMLElement>(
          "input:not([type=hidden]), textarea, select, button:not([data-modal-close])",
        );
      focusable?.focus();
    }, 30);
    onCleanup(() => window.clearTimeout(timer));
  });

  return (
    <Show when={props.open}>
      <div
        class="ui-modal-backdrop"
        onMouseDown={event => {
          if (event.target === event.currentTarget) props.onClose();
        }}
      >
        <div
          ref={panel}
          class={`ui-modal ui-modal--${props.size || "md"}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ui-modal-title"
          onMouseDown={event => event.stopPropagation()}
        >
          <header class="ui-modal__header">
            <div>
              <Show when={props.eyebrow}>
                <p class="ui-modal__eyebrow">{props.eyebrow}</p>
              </Show>
              <h2 id="ui-modal-title">{props.title}</h2>
              <Show when={props.description}>
                <p class="ui-modal__description">{props.description}</p>
              </Show>
            </div>
            <IconButton label="关闭" onClick={props.onClose} data-modal-close>
              <X size={17} />
            </IconButton>
          </header>
          <div class="ui-modal__body">{props.children}</div>
          <Show when={hasFooter}>
            <footer class="ui-modal__footer">{footer}</footer>
          </Show>
        </div>
      </div>
    </Show>
  );
};
