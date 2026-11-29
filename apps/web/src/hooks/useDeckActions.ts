import { createSignal } from "solid-js";
import type { DeckRecord } from "@inkpage/core";
import { downloadPptx } from "@inkpage/core";
import { notify } from "@inkpage/ui";
import { useDeckLibrary } from "./useDeckLibrary";

export interface DeckMenuState {
  deck: DeckRecord;
  x: number;
  y: number;
}

export interface DeckActionsOptions {
  /** Stops the autosave loop before the open deck is deleted. */
  beforeDelete?: (deck: DeckRecord) => void | Promise<void>;
  onDeleted?: (deck: DeckRecord) => void;
  onRenamed?: (deck: DeckRecord) => void;
}

/** Deck counterparts of the document actions, shared by the workspace and rail. */
export function useDeckActions(options: DeckActionsOptions = {}) {
  const library = useDeckLibrary();

  const [menu, setMenu] = createSignal<DeckMenuState | null>(null);
  const [renameTarget, setRenameTarget] = createSignal<DeckRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = createSignal<DeckRecord | null>(null);
  const [deleting, setDeleting] = createSignal(false);
  const [downloadingId, setDownloadingId] = createSignal<string | null>(null);

  function openMenu(deck: DeckRecord, point: { x: number; y: number }) {
    setMenu({ deck, x: point.x, y: point.y });
  }

  function closeMenu() {
    setMenu(null);
  }

  function requestRename(deck: DeckRecord) {
    setMenu(null);
    setRenameTarget(deck);
  }

  function requestDelete(deck: DeckRecord) {
    setMenu(null);
    setDeleteTarget(deck);
  }

  function cancelRename() {
    setRenameTarget(null);
  }

  function cancelDelete() {
    setDeleteTarget(null);
  }

  async function confirmRename(title: string) {
    const deck = renameTarget();
    if (!deck) return;
    try {
      const next = await library.rename(deck, title);
      setRenameTarget(null);
      options.onRenamed?.(next);
      notify.success("已重命名", next.title);
    } catch (error) {
      notify.error("重命名失败", error instanceof Error ? error.message : "请重试。");
    }
  }

  async function confirmDelete() {
    const deck = deleteTarget();
    if (!deck || deleting()) return;
    setDeleting(true);
    try {
      await options.beforeDelete?.(deck);
      await library.remove(deck.id);
      setDeleteTarget(null);
      notify.success("演示文稿已删除", deck.title);
      options.onDeleted?.(deck);
    } catch (error) {
      notify.error("删除失败", error instanceof Error ? error.message : "请重试。");
    } finally {
      setDeleting(false);
    }
  }

  async function duplicate(deck: DeckRecord) {
    try {
      const copy = await library.duplicate(deck);
      notify.success("已创建副本", copy.title);
    } catch (error) {
      notify.error("无法创建副本", error instanceof Error ? error.message : "请重试。");
    }
  }

  async function download(deck: DeckRecord) {
    if (downloadingId()) return;
    setDownloadingId(deck.id);
    try {
      const fileName = await downloadPptx(deck);
      notify.success("已导出 PowerPoint 演示文稿", fileName);
    } catch (error) {
      notify.error("导出失败", error instanceof Error ? error.message : "请稍后重试。");
    } finally {
      setDownloadingId(null);
    }
  }

  return {
    menu,
    openMenu,
    closeMenu,
    renameTarget,
    deleteTarget,
    deleting,
    downloadingId,
    requestRename,
    requestDelete,
    cancelRename,
    cancelDelete,
    confirmRename,
    confirmDelete,
    duplicate,
    download,
  };
}

export type DeckActions = ReturnType<typeof useDeckActions>;
