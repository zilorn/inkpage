import { createSignal, onCleanup, onMount } from "solid-js";
import type { DeckRecord } from "@inkpage/core";
import { getDeck, normalizeDeckRecord } from "@inkpage/core";
import { upsertStoredDeck } from "../stores/decks";

export type DeckSaveStatus = "loading" | "saved" | "unsaved" | "saving" | "error";

/**
 * Autosave for a deck. The whole record is snapshotted on a debounce, so
 * adding/removing slides and typing inside a slide behave the same way.
 */
export function useDeckSession(deckId: string) {
  const [deck, setDeck] = createSignal<DeckRecord | null>(null);
  const [loading, setLoading] = createSignal(true);
  const [error, setError] = createSignal<string | null>(null);
  const [saveStatus, setSaveStatus] = createSignal<DeckSaveStatus>("loading");
  const [saveError, setSaveError] = createSignal<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = createSignal<number | null>(null);

  let version = 0;
  let savedVersion = 0;
  let saveTimer: number | undefined;
  let savePromise: Promise<void> | null = null;
  let disposed = false;
  let blocked = false;

  onMount(() => {
    void load(deckId);

    const flush = () => {
      if (version > savedVersion) void saveNow();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);

    onCleanup(() => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      if (saveTimer !== undefined) window.clearTimeout(saveTimer);
      // A deleted deck must not be written back on unmount.
      if (!blocked && version > savedVersion) void saveNow();
      disposed = true;
    });
  });

  async function load(id: string) {
    setLoading(true);
    setError(null);
    setSaveStatus("loading");
    try {
      const record = await getDeck(id);
      if (!record) {
        setError("找不到这份演示文稿，它可能已被删除。");
        setSaveStatus("error");
        return;
      }
      const normalized = normalizeDeckRecord(record);
      version = 0;
      savedVersion = 0;
      setDeck(normalized);
      setLastSavedAt(normalized.updatedAt);
      setSaveStatus("saved");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "演示文稿加载失败。");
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

  function update(updater: (current: DeckRecord) => DeckRecord) {
    const current = deck();
    if (!current) return;
    const next = updater(current);
    if (next === current) return;
    setDeck(next);
    version += 1;
    scheduleSave();
  }

  function updateTitle(title: string) {
    update(current => ({ ...current, title }));
  }

  async function saveNow() {
    if (blocked) return;
    const current = deck();
    if (!current) return;
    if (savePromise) return savePromise;
    if (saveTimer !== undefined) {
      window.clearTimeout(saveTimer);
      saveTimer = undefined;
    }

    const versionAtStart = version;
    const snapshot: DeckRecord = { ...current, updatedAt: Date.now() };

    setSaveStatus("saving");
    setSaveError(null);
    savePromise = (async () => {
      try {
        await upsertStoredDeck(snapshot);
        savedVersion = Math.max(savedVersion, versionAtStart);
        if (!disposed) {
          setLastSavedAt(snapshot.updatedAt);
          setDeck(currentDeck =>
            currentDeck ? { ...currentDeck, updatedAt: snapshot.updatedAt } : currentDeck,
          );
          if (version > versionAtStart) scheduleSave(120);
          else setSaveStatus("saved");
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
    deck,
    loading,
    error,
    saveStatus,
    saveError,
    lastSavedAt,
    update,
    updateTitle,
    saveNow,
    stopSaving,
    reload: () => load(deckId),
  };
}
