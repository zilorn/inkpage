import {
  Show,
  createEffect,
  createSignal,
  onCleanup,
  onMount,
  type Component,
} from "solid-js";
import { Portal } from "solid-js/web";
import { Copy, Download, ExternalLink, PencilLine, Trash2 } from "lucide-solid";


const VIEWPORT_MARGIN = 8;

export interface DocumentContextMenuProps {
  menu: { x: number; y: number; title: string };
  /** The item is the one currently open in its editor. */
  active: boolean;
  /** Noun used in labels, such as 文档 or 演示. */
  noun?: string;
  downloadLabel?: string;
  deleteLabel?: string;
  onClose: () => void;
  onOpen: () => void;
  onRename: () => void;
  onDuplicate: () => void;
  onDownload: () => void;
  onDelete: () => void;
}

/**
 * Client-side document menu, portalled to `document.body` with fixed
 * coordinates: the rail clips its own content and is a fixed drawer below
 * 1080px, so an inline panel would be cut off. Styling reuses `.ctx-menu`.
 */
export const DocumentContextMenu: Component<DocumentContextMenuProps> = props => {
  const [position, setPosition] = createSignal<{ left: number; top: number } | null>(null);
  let panel: HTMLDivElement | undefined;

  const place = () => {
    if (!panel || !panel.isConnected) return;
    const width = panel.offsetWidth;
    const height = panel.offsetHeight;
    let left = props.menu.x;
    let top = props.menu.y;

    if (left + width > window.innerWidth - VIEWPORT_MARGIN) left = props.menu.x - width;
    if (top + height > window.innerHeight - VIEWPORT_MARGIN) top = props.menu.y - height;

    left = Math.min(
      Math.max(VIEWPORT_MARGIN, left),
      Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN),
    );
    top = Math.min(
      Math.max(VIEWPORT_MARGIN, top),
      Math.max(VIEWPORT_MARGIN, window.innerHeight - height - VIEWPORT_MARGIN),
    );
    setPosition({ left, top });
  };

  createEffect(() => {
    // Re-place when the menu is reopened for another document.
    props.menu.x;
    props.menu.y;
    requestAnimationFrame(place);
  });

  onMount(() => {
    requestAnimationFrame(() => {
      place();
      panel?.focus({ preventScroll: true });
    });

    // A `contextmenu` on another row fires right after its `pointerdown`, so
    // the menu is allowed one frame to appear before scroll can dismiss it.
    let scrollArmed = false;
    const armTimer = window.setTimeout(() => {
      scrollArmed = true;
    }, 200);

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && panel?.contains(target)) return;
      props.onClose();
    };
    const onScroll = (event: Event) => {
      if (!scrollArmed) return;
      const target = event.target as Node | null;
      if (target && panel?.contains(target)) return;
      props.onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        props.onClose();
        return;
      }
      if (event.key === "Tab") {
        const list = items();
        if (!list.length) return;
        event.preventDefault();
        event.stopPropagation();
        const current = list.indexOf(document.activeElement as HTMLElement);
        const next = event.shiftKey
          ? current <= 0
            ? list.length - 1
            : current - 1
          : current < 0 || current >= list.length - 1
            ? 0
            : current + 1;
        list[next]?.focus();
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        const list = items();
        if (!list.length) return;
        event.preventDefault();
        event.stopPropagation();
        const current = list.indexOf(document.activeElement as HTMLElement);
        const next =
          event.key === "ArrowDown"
            ? current < 0
              ? 0
              : (current + 1) % list.length
            : current <= 0
              ? list.length - 1
              : current - 1;
        list[next]?.focus();
        return;
      }
      if (event.key === "Home" || event.key === "End") {
        const list = items();
        if (!list.length) return;
        event.preventDefault();
        event.stopPropagation();
        list[event.key === "Home" ? 0 : list.length - 1]?.focus();
      }
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("scroll", onScroll, true);
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", props.onClose);
    window.addEventListener("blur", props.onClose);

    onCleanup(() => {
      window.clearTimeout(armTimer);
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", props.onClose);
      window.removeEventListener("blur", props.onClose);
    });
  });

  const items = () =>
    panel
      ? Array.from(panel.querySelectorAll<HTMLElement>(".ctx-menu__item:not(:disabled)"))
      : [];

  // The action runs first: `onClose` unmounts the menu, and callers read the
  // `Show` accessor that provides `menu` (reading it after close throws).
  const run = (action: () => void) => {
    action();
    props.onClose();
  };

  return (
    <Portal mount={document.body}>
      <div
        ref={panel}
        class="ctx-menu doc-menu"
        role="menu"
        aria-label={`${props.noun || "文档"}操作：${props.menu.title}`}
        tabIndex={-1}
        style={{
          left: `${position()?.left ?? 0}px`,
          top: `${position()?.top ?? 0}px`,
          visibility: position() ? "visible" : "hidden",
        }}
        onContextMenu={event => event.preventDefault()}
      >
        <div class="doc-menu__title" title={props.menu.title}>
          {props.menu.title}
        </div>
        <button
          type="button"
          class="ctx-menu__item"
          role="menuitem"
          disabled={props.active}
          onClick={() => run(props.onOpen)}
        >
          <span class="ctx-menu__icon">
            <ExternalLink size={14} />
          </span>
          <span class="ctx-menu__text">打开</span>
          <Show when={props.active}>
            <span class="ctx-menu__hint">当前</span>
          </Show>
        </button>
        <button
          type="button"
          class="ctx-menu__item"
          role="menuitem"
          onClick={() => run(props.onRename)}
        >
          <span class="ctx-menu__icon">
            <PencilLine size={14} />
          </span>
          <span class="ctx-menu__text">重命名</span>
        </button>
        <button
          type="button"
          class="ctx-menu__item"
          role="menuitem"
          onClick={() => run(props.onDuplicate)}
        >
          <span class="ctx-menu__icon">
            <Copy size={14} />
          </span>
          <span class="ctx-menu__text">创建副本</span>
        </button>
        <button
          type="button"
          class="ctx-menu__item"
          role="menuitem"
          onClick={() => run(props.onDownload)}
        >
          <span class="ctx-menu__icon">
            <Download size={14} />
          </span>
          <span class="ctx-menu__text">{props.downloadLabel || "下载 .docx"}</span>
        </button>
        <div class="ctx-menu__separator" role="separator" />
        <button
          type="button"
          class="ctx-menu__item"
          role="menuitem"
          data-danger="true"
          onClick={() => run(props.onDelete)}
        >
          <span class="ctx-menu__icon">
            <Trash2 size={14} />
          </span>
          <span class="ctx-menu__text">{props.deleteLabel || "删除文档"}</span>
        </button>
      </div>
    </Portal>
  );
};
