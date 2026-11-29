import {
  Show,
  createEffect,
  createSignal,
  onCleanup,
  onMount,
  type Component,
  type JSX,
} from "solid-js";
import { Portal } from "solid-js/web";
import { ChevronRight } from "lucide-solid";

export interface PopoverProps {
  trigger: (open: boolean) => JSX.Element;
  children: (close: () => void) => JSX.Element;
  align?: "start" | "end" | "center";
  class?: string;
  panelClass?: string;
  title?: string;
}

const ANCHOR_GAP = 7;
const VIEWPORT_MARGIN = 8;

/**
 * The panel is rendered into `document.body` with fixed positioning. Ancestors
 * that clip (`overflow: hidden` on the ribbon body / workspace scroll) or that
 * paint above each other (the top bar's `backdrop-filter` stacking context)
 * would otherwise swallow the menu.
 */
export const Popover: Component<PopoverProps> = props => {
  const [open, setOpen] = createSignal(false);
  const [position, setPosition] = createSignal<{ top: number; left: number } | null>(null);
  let root: HTMLDivElement | undefined;
  let panel: HTMLDivElement | undefined;

  const close = () => setOpen(false);

  const place = () => {
    if (!root || !panel) return;
    const anchor = root.getBoundingClientRect();
    const width = panel.offsetWidth;
    const height = panel.offsetHeight;

    const roomBelow = window.innerHeight - anchor.bottom - ANCHOR_GAP;
    const roomAbove = anchor.top - ANCHOR_GAP;
    let top = anchor.bottom + ANCHOR_GAP;
    if (height > roomBelow && roomAbove > roomBelow) top = anchor.top - ANCHOR_GAP - height;
    top = Math.max(
      VIEWPORT_MARGIN,
      Math.min(top, window.innerHeight - height - VIEWPORT_MARGIN),
    );

    let left = anchor.left;
    if (props.align === "end") left = anchor.right - width;
    else if (props.align === "center") left = anchor.left + (anchor.width - width) / 2;
    left = Math.max(
      VIEWPORT_MARGIN,
      Math.min(left, window.innerWidth - width - VIEWPORT_MARGIN),
    );

    setPosition({ top, left });
  };

  const schedulePlace = () => {
    if (panel) place();
    else requestAnimationFrame(() => place());
  };

  createEffect(() => {
    if (!open()) {
      setPosition(null);
      return;
    }
    schedulePlace();
  });

  onMount(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!open()) return;
      const target = event.target as Node | null;
      if (!target) return;
      if (root?.contains(target) || panel?.contains(target)) return;
      close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (open() && event.key === "Escape") {
        event.stopPropagation();
        close();
      }
    };
    const onViewportChange = () => {
      if (open()) place();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    // Keep the fixed panel glued to its trigger while any scroll container moves.
    document.addEventListener("scroll", onViewportChange, true);
    window.addEventListener("resize", onViewportChange);
    onCleanup(() => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("scroll", onViewportChange, true);
      window.removeEventListener("resize", onViewportChange);
    });
  });

  return (
    <div class={`ui-popover ${props.class || ""}`} ref={root}>
      <div class="ui-popover__trigger" onClick={() => setOpen(value => !value)}>
        {props.trigger(open())}
      </div>
      <Show when={open()}>
        <Portal mount={document.body}>
          <div
            ref={panel}
            class={`ui-popover__panel ${props.panelClass || ""}`}
            style={{
              top: `${position()?.top ?? 0}px`,
              left: `${position()?.left ?? 0}px`,
              visibility: position() ? "visible" : "hidden",
            }}
            role="dialog"
            aria-label={props.title}
          >
            {props.children(close)}
          </div>
        </Portal>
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
