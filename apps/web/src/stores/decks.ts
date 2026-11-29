import { createSignal } from "solid-js";
import type { DeckRecord } from "@inkpage/core";
import { createDemoDeck, deleteDeck, listDecks, makeId, saveDeck } from "@inkpage/core";

const SEED_KEY = "inkpage.decks.seeded";
const [decks, setDecks] = createSignal<DeckRecord[]>([]);
const [loading, setLoading] = createSignal(true);
const [error, setError] = createSignal<string | null>(null);

let loadPromise: Promise<void> | null = null;

function sortDecks(items: DeckRecord[]) {
  return [...items].sort((a, b) => b.updatedAt - a.updatedAt);
}

function hasSeeded() {
  try {
    return localStorage.getItem(SEED_KEY) === "1";
  } catch {
    return false;
  }
}

function markSeeded() {
  try {
    localStorage.setItem(SEED_KEY, "1");
  } catch {
    // Non-essential.
  }
}

export async function loadDecks() {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    setLoading(true);
    setError(null);
    try {
      let items = await listDecks();
      if (items.length === 0 && !hasSeeded()) {
        const demo = createDemoDeck();
        await saveDeck(demo);
        markSeeded();
        items = [demo];
      }
      setDecks(sortDecks(items));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "无法读取演示文稿库。");
    } finally {
      setLoading(false);
    }
  })();
  try {
    await loadPromise;
  } finally {
    loadPromise = null;
  }
}

export async function upsertStoredDeck(deck: DeckRecord) {
  await saveDeck(deck);
  markSeeded();
  setDecks(current => sortDecks([deck, ...current.filter(item => item.id !== deck.id)]));
}

export async function removeStoredDeck(id: string) {
  await deleteDeck(id);
  setDecks(current => current.filter(item => item.id !== id));
}

export async function duplicateStoredDeck(deck: DeckRecord): Promise<DeckRecord> {
  const now = Date.now();
  const copy: DeckRecord = {
    ...deck,
    id: makeId("deck"),
    title: `${deck.title} 副本`,
    slides: deck.slides.map(slide => ({
      ...slide,
      id: makeId("slide"),
      elements: slide.elements.map(element => ({ ...element, id: makeId("el") })),
    })),
    createdAt: now,
    updatedAt: now,
  };
  await upsertStoredDeck(copy);
  return copy;
}

export { decks, loading, error };
