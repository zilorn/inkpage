import { createSignal, onCleanup, onMount } from "solid-js";
import type { DocRecord, PageSettings } from "@inkpage/core";
import { normalizePageSettings } from "@inkpage/core";
import { getDocument } from "@inkpage/core";
import { upsertStoredDocument } from "../stores/documents";

export type SaveStatus = "loading" | "saved" | "unsaved" | "saving" | "error";

export function useDocumentSession(docId: string) {
  const [doc, setDoc] = createSignal<DocRecord | null>(null);
  const [loading, setLoading] = createSignal(true);
  const [error, setError] = createSignal<string | null>(null);
  const [saveStatus, setSaveStatus] = createSignal<SaveStatus>("loading");
  const [saveError, setSaveError] = createSignal<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = createSignal<number | null>(null);

  let latestHtml = "";
  let version = 0;
  let savedVersion = 0;
  let saveTimer: number | undefined;
  let savePromise: Promise<void> | null = null;
  let disposed = false;
  let blocked = false;

  onMount(() => {
    void load(docId);
    const onPageHide = () => {
      if (version > savedVersion) void saveNow();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden" && version > savedVersion) void saveNow();
    };
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibility);

    onCleanup(() => {
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibility);
      if (saveTimer !== undefined) window.clearTimeout(saveTimer);
      // A deleted document must not be written back on unmount.
      if (!blocked && version > savedVersion) void saveNow();
      disposed = true;
    });
  });

  async function load(id: string) {
    setLoading(true);
    setError(null);
    setSaveStatus("loading");
    try {
      const record = await getDocument(id);
      if (!record) {
        setError("找不到这份文档，它可能已被删除。");
        setSaveStatus("error");
        return;
      }
      const normalized: DocRecord = {
        ...record,
        page: normalizePageSettings(record.page),
        version: 1,
      };
      latestHtml = normalized.html;
      version = 0;
      savedVersion = 0;
      setDoc(normalized);
      setLastSavedAt(normalized.updatedAt);
      setSaveStatus("saved");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "文档加载失败。");
      setSaveStatus("error");
    } finally {
      setLoading(false);
    }
  }

  function scheduleSave(delay = 900) {
    if (blocked) return;
    if (saveTimer !== undefined) window.clearTimeout(saveTimer);
    setSaveStatus("unsaved");
    saveTimer = window.setTimeout(() => {
      saveTimer = undefined;
      void saveNow();
    }, delay);
  }

  function updateHtml(html: string) {
    if (!doc() || html === latestHtml) return;
    latestHtml = html;
    version += 1;
    scheduleSave();
  }

  function updateTitle(title: string) {
    const current = doc();
    if (!current) return;
    setDoc({ ...current, title });
    version += 1;
    scheduleSave();
  }

  function updatePage(page: PageSettings) {
    const current = doc();
    if (!current) return;
    setDoc({ ...current, page: normalizePageSettings(page) });
    version += 1;
    scheduleSave();
  }

  async function saveNow() {
    if (blocked) return;
    const current = doc();
    if (!current) return;
    if (savePromise) return savePromise;
    if (saveTimer !== undefined) {
      window.clearTimeout(saveTimer);
      saveTimer = undefined;
    }

    const versionAtStart = version;
    const snapshot: DocRecord = {
      ...current,
      html: latestHtml,
      page: normalizePageSettings(current.page),
      updatedAt: Date.now(),
    };

    setSaveStatus("saving");
    setSaveError(null);
    savePromise = (async () => {
      try {
        await upsertStoredDocument(snapshot);
        savedVersion = Math.max(savedVersion, versionAtStart);
        if (!disposed) {
          setLastSavedAt(snapshot.updatedAt);
          setDoc(currentDoc =>
            currentDoc ? { ...currentDoc, updatedAt: snapshot.updatedAt } : currentDoc,
          );
          if (version > versionAtStart) {
            scheduleSave(120);
          } else {
            setSaveStatus("saved");
          }
        }
      } catch (cause) {
        if (!disposed) {
          setSaveStatus("error");
          setSaveError(cause instanceof Error ? cause.message : "保存失败，请重试。");
        }
      } finally {
        savePromise = null;
      }
    })();

    await savePromise;
  }

  /**
   * Freezes the autosave loop (clearing pending edits) and waits for an
   * in-flight save, so a caller can delete the record without it resurfacing.
   */
  async function stopSaving() {
    blocked = true;
    if (saveTimer !== undefined) {
      window.clearTimeout(saveTimer);
      saveTimer = undefined;
    }
    if (savePromise) {
      try {
        await savePromise;
      } catch {
        // The in-flight save reports its own error state.
      }
    }
  }

  return {
    doc,
    loading,
    error,
    saveStatus,
    saveError,
    lastSavedAt,
    updateHtml,
    updateTitle,
    updatePage,
    saveNow,
    stopSaving,
    reload: () => load(docId),
    initialHtml: () => doc()?.html || "",
  };
}
