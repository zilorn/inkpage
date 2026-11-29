import { createSignal } from "solid-js";
import type { DocRecord } from "../lib/types";
import { notify } from "../components/ui/Toast";
import { downloadDocx } from "../services/export";
import { useDocumentLibrary } from "./useDocumentLibrary";

export interface DocumentMenuState {
  doc: DocRecord;
  x: number;
  y: number;
}

export interface DocumentActionsOptions {
  /**
   * Runs right before the record is removed. The editor uses it to stop the
   * autosave loop, otherwise unmounting the route writes the document back.
   */
  beforeDelete?: (doc: DocRecord) => void | Promise<void>;
  /** Runs after the record is gone; the editor navigates home when it was open. */
  onDeleted?: (doc: DocRecord) => void;
  /** Runs after a rename; the editor mirrors it into the open session. */
  onRenamed?: (doc: DocRecord) => void;
}

/**
 * Document operations shared by the workspace cards and the sidebar list. The
 * menu, dialogs and busy flags live here so both surfaces behave the same.
 */
export function useDocumentActions(options: DocumentActionsOptions = {}) {
  const library = useDocumentLibrary();

  const [menu, setMenu] = createSignal<DocumentMenuState | null>(null);
  const [renameTarget, setRenameTarget] = createSignal<DocRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = createSignal<DocRecord | null>(null);
  const [deleting, setDeleting] = createSignal(false);
  const [downloadingId, setDownloadingId] = createSignal<string | null>(null);

  function openMenu(doc: DocRecord, point: { x: number; y: number }) {
    setMenu({ doc, x: point.x, y: point.y });
  }

  function closeMenu() {
    setMenu(null);
  }

  function requestRename(doc: DocRecord) {
    setMenu(null);
    setRenameTarget(doc);
  }

  function requestDelete(doc: DocRecord) {
    setMenu(null);
    setDeleteTarget(doc);
  }

  function cancelRename() {
    setRenameTarget(null);
  }

  function cancelDelete() {
    setDeleteTarget(null);
  }

  async function confirmRename(title: string) {
    const doc = renameTarget();
    if (!doc) return;
    try {
      const next = await library.rename(doc, title);
      setRenameTarget(null);
      options.onRenamed?.(next);
      notify.success("已重命名", next.title);
    } catch (error) {
      notify.error("重命名失败", error instanceof Error ? error.message : "请重试。");
    }
  }

  async function confirmDelete() {
    const doc = deleteTarget();
    if (!doc || deleting()) return;
    setDeleting(true);
    try {
      await options.beforeDelete?.(doc);
      await library.remove(doc.id);
      setDeleteTarget(null);
      notify.success("文档已删除", doc.title);
      options.onDeleted?.(doc);
    } catch (error) {
      notify.error("删除失败", error instanceof Error ? error.message : "请重试。");
    } finally {
      setDeleting(false);
    }
  }

  async function duplicate(doc: DocRecord) {
    try {
      const copy = await library.duplicate(doc);
      notify.success("已创建副本", copy.title);
    } catch (error) {
      notify.error("无法创建副本", error instanceof Error ? error.message : "请重试。");
    }
  }

  async function download(doc: DocRecord) {
    if (downloadingId()) return;
    setDownloadingId(doc.id);
    try {
      const fileName = await downloadDocx({
        html: doc.html,
        page: doc.page,
        title: doc.title,
      });
      notify.success("已导出 Word 文档", fileName);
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

export type DocumentActions = ReturnType<typeof useDocumentActions>;
