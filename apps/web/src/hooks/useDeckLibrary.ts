import { onMount } from "solid-js";
import type { DeckRecord, DeckTemplate } from "@inkpage/core";
import {
  createBlankDeck,
  createDeckFromTemplate,
  createImportedDeck,
  importPptxFile,
} from "@inkpage/core";
import {
  decks,
  duplicateStoredDeck,
  error,
  loadDecks,
  loading,
  removeStoredDeck,
  upsertStoredDeck,
} from "../stores/decks";

export function useDeckLibrary(options: { autoLoad?: boolean } = {}) {
  onMount(() => {
    if (options.autoLoad !== false) void loadDecks();
  });

  async function createBlank() {
    const deck = createBlankDeck();
    await upsertStoredDeck(deck);
    return deck;
  }

  async function createFromTemplate(template: DeckTemplate) {
    const deck = createDeckFromTemplate(template);
    await upsertStoredDeck(deck);
    return deck;
  }

  async function importFile(file: File) {
    const result = await importPptxFile(file);
    const deck = createImportedDeck({
      title: result.title.trim() || "导入的演示",
      slides: result.slides,
      size: result.size,
      themeId: result.themeId,
      source: result.source,
    });
    await upsertStoredDeck(deck);
    return { deck, messages: result.messages };
  }

  async function rename(deck: DeckRecord, title: string) {
    const next: DeckRecord = {
      ...deck,
      title: title.trim() || "未命名演示",
      updatedAt: Date.now(),
    };
    await upsertStoredDeck(next);
    return next;
  }

  async function duplicate(deck: DeckRecord) {
    return duplicateStoredDeck(deck);
  }

  async function remove(id: string) {
    await removeStoredDeck(id);
  }

  async function refresh() {
    await loadDecks();
  }

  return {
    decks,
    loading,
    error,
    refresh,
    createBlank,
    createFromTemplate,
    importFile,
    rename,
    duplicate,
    remove,
  };
}
