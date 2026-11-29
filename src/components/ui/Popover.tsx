import {
  Show,
  createSignal,
  onCleanup,
  onMount,
  type Component,
  type JSX,
} from "solid-js";
import { ChevronRight } from "lucide-solid";

export interface PopoverProps {
  trigger: (open: boolean) => JSX.Element;
  children: (close: () => void) => JSX.Element;
  align?: "start" | "end" | "center";
  class?: string;
  panelClass?: string;
  title?: string;
}

export const Popover: Component<PopoverProps> = props => {
  const [open, setOpen] = createSignal(false);
  let root: HTMLDivElement | undefined;

  const close = () => setOpen(false);

  onMount(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!open()) return;
      if (root && !root.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (open() && event.key === "Escape") {
        event.stopPropagation();
        close();
      }
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    onCleanup(() => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
    });
  });

  return (
    <div class={`ui-popover ${props.class || ""}`} ref={root}>
      <div class="ui-popover__trigger" onClick={() => setOpen(value => !value)}>
        {props.trigger(open())}
      </div>
      <Show when={open()}>
        <div
          class={`ui-popover__panel ui-popover__panel--${props.align || "start"} ${
            props.panelClass || ""
          }`}
          role="dialog"
          aria-label={props.title}
        >
          {props.children(close)}
        </div>
      </Show>
    </div>
  );
};

export const MenuLabel: Component<{ children: JSX.Element }> = props => (
  <div class="ui-menu__label">{props.children}</div>
);

export const MenuItem: Component<{
  icon?: JSX.Element;
  label: string;
  hint?: string;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}> = props => (
  <button
    type="button"
    class="ui-menu__item"
    data-danger={props.danger ? "true" : undefined}
    disabled={props.disabled}
    onClick={props.onClick}
  >
    <span class="ui-menu__icon">{props.icon}</span>
    <span class="ui-menu__text">{props.label}</span>
    <Show when={props.hint}>
      <span class="ui-menu__hint">{props.hint}</span>
    </Show>
    <Show when={!props.hint}>
      <ChevronRight size={13} class="ui-menu__chevron" aria-hidden="true" />
    </Show>
  </button>
);

export const MenuSeparator: Component = () => <div class="ui-menu__separator" role="separator" />;

export const MenuShortcut: Component<{ children: JSX.Element }> = props => (
  <span class="ui-menu__hint">{props.children}</span>
);
