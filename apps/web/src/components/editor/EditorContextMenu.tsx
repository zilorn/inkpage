import {
  For,
  Show,
  createEffect,
  createSignal,
  onCleanup,
  onMount,
  type Component,
  type JSX,
} from "solid-js";
import { Portal } from "solid-js/web";
import type { Editor } from "@tiptap/core";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bold,
  CalendarDays,
  ChevronDown,
  ClipboardPaste,
  Columns3,
  Copy,
  Eraser,
  ExternalLink,
  Heading,
  Highlighter,
  Image as ImageIcon,
  Italic,
  ListTree,
  Merge,
  Minus,
  Pencil,
  Rows3,
  Scissors,
  SeparatorHorizontal,
  Sigma,
  Split,
  Strikethrough,
  Table2,
  TextSelect,
  Trash2,
  Underline,
  Unlink,
} from "lucide-solid";
import { TableSizeGrid } from "./TableSizeGrid";
import { getEditorUiState, insertTable } from "@inkpage/core";
import {
  buildContextMenu,
  runContextMenuCommand,
  type ContextMenuCommand,
  type ContextMenuItem,
} from "@inkpage/core";

const VIEWPORT_MARGIN = 8;

function menuIcon(command: ContextMenuCommand): JSX.Element {
  switch (command) {
    case "cut":
      return <Scissors size={14} />;
    case "copy":
    case "linkCopy":
      return <Copy size={14} />;
    case "paste":
      return <ClipboardPaste size={14} />;
    case "toggleBold":
      return <Bold size={14} />;
    case "toggleItalic":
      return <Italic size={14} />;
    case "toggleUnderline":
      return <Underline size={14} />;
    case "toggleStrike":
      return <Strikethrough size={14} />;
    case "toggleHighlight":
      return <Highlighter size={14} />;
    case "clearFormat":
      return <Eraser size={14} />;
    case "linkOpen":
      return <ExternalLink size={14} />;
    case "linkEdit":
      return <Pencil size={14} />;
    case "linkRemove":
      return <Unlink size={14} />;
    case "selectAll":
      return <TextSelect size={14} />;
    case "insertTable":
      return <Table2 size={14} />;
    case "insertImage":
      return <ImageIcon size={14} />;
    case "insertHorizontalRule":
      return <Minus size={14} />;
    case "insertPageBreak":
      return <SeparatorHorizontal size={14} />;
    case "insertToc":
      return <ListTree size={14} />;
    case "insertDate":
      return <CalendarDays size={14} />;
    case "insertEquation":
    case "editEquation":
      return <Sigma size={14} />;
    case "rowBefore":
      return <ArrowUp size={14} />;
    case "rowAfter":
      return <ArrowDown size={14} />;
    case "colBefore":
      return <ArrowLeft size={14} />;
    case "colAfter":
      return <ArrowRight size={14} />;
    case "deleteRow":
      return <Rows3 size={14} />;
    case "deleteColumn":
      return <Columns3 size={14} />;
    case "mergeCells":
      return <Merge size={14} />;
    case "splitCell":
      return <Split size={14} />;
    case "toggleHeader":
      return <Heading size={14} />;
    case "deleteTable":
    case "deleteImage":
    case "deleteEquation":
      return <Trash2 size={14} />;
    default:
      return null;
  }
}

export interface EditorContextMenuProps {
  editor: Editor;
  x: number;
  y: number;
  onClose: () => void;
  onRequestImage: () => void;
  onEditLink: () => void;
  onRequestEquation: () => void;
  onEditEquation: () => void;
  onError: (title: string, detail?: string) => void;
}

/**
 * The menu is portalled to `document.body` with fixed coordinates: the editor
 * page layer scrolls and clips, so an inline panel would be cut off or hidden
 * behind the page canvas.
 */
export const EditorContextMenu: Component<EditorContextMenuProps> = props => {
  const state = getEditorUiState(props.editor);
  const sections = buildContextMenu(props.editor, state);
  const [gridOpen, setGridOpen] = createSignal(false);
  const [position, setPosition] = createSignal<{ left: number; top: number } | null>(null);
  let panel: HTMLDivElement | undefined;

  const place = () => {
    if (!panel || !panel.isConnected) return;
    const width = panel.offsetWidth;
    const height = panel.offsetHeight;
    let left = props.x;
    let top = props.y;

    if (left + width > window.innerWidth - VIEWPORT_MARGIN) left = props.x - width;
    if (top + height > window.innerHeight - VIEWPORT_MARGIN) top = props.y - height;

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
    // The table grid changes the panel height, so clamp again once it expands.
    gridOpen();
    requestAnimationFrame(place);
  });

  onMount(() => {
    // Focus after the contextmenu event has finished so the contenteditable
    // does not reclaim focus. Keyboard handling below does not depend on it.
    requestAnimationFrame(() => {
      place();
      panel?.focus({ preventScroll: true });
    });

    // `setTextSelection` may scroll the caret into view just before the menu
    // mounts; ignore that first scroll so the menu is not closed instantly.
    let scrollArmed = false;
    const armTimer = window.setTimeout(() => {
      scrollArmed = true;
    }, 220);

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && panel?.contains(target)) return;
      props.onClose();
    };
    const onScroll = (event: Event) => {
      if (!scrollArmed) return;
      const target = event.target as Node | null;
      // Scrolling the menu itself must not dismiss it.
      if (target && panel?.contains(target)) return;
      props.onClose();
    };
    const onResize = () => props.onClose();
    const onBlur = () => props.onClose();
    const onKeyDownCapture = (event: KeyboardEvent) => onKeyDown(event);

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("scroll", onScroll, true);
    document.addEventListener("keydown", onKeyDownCapture, true);
    window.addEventListener("resize", onResize);
    window.addEventListener("blur", onBlur);

    onCleanup(() => {
      window.clearTimeout(armTimer);
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("keydown", onKeyDownCapture, true);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("blur", onBlur);
    });
  });

  const menuItems = () =>
    panel
      ? Array.from(panel.querySelectorAll<HTMLElement>(".ctx-menu__item:not(:disabled)"))
      : [];

  const focusables = () =>
    panel
      ? Array.from(
          panel.querySelectorAll<HTMLElement>(
            ".ctx-menu__item:not(:disabled), .table-picker__cell:not(:disabled)",
          ),
        )
      : [];

  const moveFocus = (list: HTMLElement[], direction: 1 | -1) => {
    if (!list.length) return;
    const current = list.indexOf(document.activeElement as HTMLElement);
    const next =
      direction === 1
        ? current < 0
          ? 0
          : (current + 1) % list.length
        : current <= 0
          ? list.length - 1
          : current - 1;
    list[next]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    // Typing while the menu is open dismisses it and keeps the keystroke.
    if (
      event.key.length === 1 &&
      event.key !== " " &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey
    ) {
      props.onClose();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      props.onClose();
      return;
    }
    if (event.key === "Tab") {
      const list = focusables();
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
    if (event.key === "ArrowDown") {
      event.preventDefault();
      event.stopPropagation();
      moveFocus(menuItems(), 1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      event.stopPropagation();
      moveFocus(menuItems(), -1);
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      const list = menuItems();
      if (!list.length) return;
      event.preventDefault();
      event.stopPropagation();
      list[event.key === "Home" ? 0 : list.length - 1]?.focus();
    }
  };

  const handleItem = (item: ContextMenuItem) => {
    if (item.disabled) return;
    if (item.id === "insertTable") {
      setGridOpen(value => !value);
      return;
    }
    props.onClose();
    void runContextMenuCommand(props.editor, state, item.id, {
      requestImage: props.onRequestImage,
      editLink: props.onEditLink,
      requestEquation: props.onRequestEquation,
      editEquation: props.onEditEquation,
      notifyError: props.onError,
    });
  };

  return (
    <Portal mount={document.body}>
      <div
        ref={panel}
        class="ctx-menu"
        role="menu"
        aria-label="编辑操作"
        tabIndex={-1}
        style={{
          left: `${position()?.left ?? 0}px`,
          top: `${position()?.top ?? 0}px`,
          visibility: position() ? "visible" : "hidden",
        }}
        onContextMenu={event => event.preventDefault()}
      >
        <For each={sections}>
          {(section, sectionIndex) => (
            <>
              <Show when={sectionIndex() > 0}>
                <div class="ctx-menu__separator" role="separator" />
              </Show>
              <Show when={section.label}>
                <div class="ctx-menu__label">{section.label}</div>
              </Show>
              <For each={section.items}>
                {item => (
                  <>
                    <button
                      type="button"
                      class="ctx-menu__item"
                      role={item.active === undefined ? "menuitem" : "menuitemcheckbox"}
                      aria-checked={item.active === undefined ? undefined : Boolean(item.active)}
                      aria-haspopup={item.id === "insertTable" ? "menu" : undefined}
                      aria-expanded={item.id === "insertTable" ? gridOpen() : undefined}
                      data-active={item.active ? "true" : undefined}
                      data-danger={item.danger ? "true" : undefined}
                      disabled={item.disabled}
                      onClick={() => handleItem(item)}
                    >
                      <span class="ctx-menu__icon">{menuIcon(item.id)}</span>
                      <span class="ctx-menu__text">{item.label}</span>
                      <Show when={item.id === "insertTable"}>
                        <span
                          class="ctx-menu__chevron"
                          data-open={gridOpen() ? "true" : undefined}
                          aria-hidden="true"
                        >
                          <ChevronDown size={13} />
                        </span>
                      </Show>
                      <Show when={item.hint}>
                        <span class="ctx-menu__hint">{item.hint}</span>
                      </Show>
                    </button>
                    <Show when={item.id === "insertTable" && gridOpen()}>
                      <div class="ctx-menu__grid">
                        <TableSizeGrid
                          onPick={(rows, cols) => {
                            insertTable(props.editor, rows, cols);
                            props.onClose();
                          }}
                        />
                      </div>
                    </Show>
                  </>
                )}
              </For>
            </>
          )}
        </For>
      </div>
    </Portal>
  );
};
