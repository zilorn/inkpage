import type { DocRecord } from "./types";
import type { DeckRecord } from "./slides/types";
import { createDemoDocument } from "./demo";

const DB_NAME = "inkpage";
// Version 2 adds the presentation store. Both stores must be created in the
// same upgrade so opening either one never hits a VersionError.
const DB_VERSION = 2;
const DOCUMENT_STORE = "documents";
const DECK_STORE = "decks";
const DOC_FALLBACK_KEY = "inkpage.documents.v1";
const DECK_FALLBACK_KEY = "inkpage.decks.v1";
const DECK_FALLBACK_LIMIT = 8;

let databasePromise: Promise<IDBDatabase | null> | null = null;

function canUseIndexedDb() {
  return typeof indexedDB !== "undefined";
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (!canUseIndexedDb()) return Promise.resolve(null);
  if (databasePromise) return databasePromise;

  databasePromise = new Promise(resolve => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DOCUMENT_STORE)) {
        const store = db.createObjectStore(DOCUMENT_STORE, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt");
      }
      if (!db.objectStoreNames.contains(DECK_STORE)) {
        const store = db.createObjectStore(DECK_STORE, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });

  return databasePromise;
}

function readFallback<T>(key: string): T[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "[]") as T[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeFallback<T>(key: string, records: T[]) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(records));
  } catch {
    // IndexedDB is the primary store. The small fallback simply gives up when
    // a record with embedded images exceeds localStorage's quota.
  }
}

function upsertFallback<T extends { id: string }>(key: string, record: T, limit = 12) {
  const records = readFallback<T>(key).filter(item => item.id !== record.id);
  records.unshift(record);
  return records.slice(0, limit);
}

async function transact<T>(
  storeName: string,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T | null> {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise<T | null>(resolve => {
    try {
      const tx = db.transaction(storeName, mode);
      const request = run(tx.objectStore(storeName));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      tx.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function listDocuments(): Promise<DocRecord[]> {
  const db = await openDatabase();
  if (db) {
    const docs = await transact<DocRecord[]>(DOCUMENT_STORE, "readonly", store => store.getAll());
    if (docs) return docs.sort((a, b) => b.updatedAt - a.updatedAt);
  }
  return readFallback<DocRecord>(DOC_FALLBACK_KEY).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getDocument(id: string): Promise<DocRecord | undefined> {
  const db = await openDatabase();
  if (db) {
    const doc = await transact<DocRecord | undefined>(DOCUMENT_STORE, "readonly", store =>
      store.get(id),
    );
    if (doc) return doc;
  }
  return readFallback<DocRecord>(DOC_FALLBACK_KEY).find(doc => doc.id === id);
}

export async function saveDocument(doc: DocRecord): Promise<void> {
  const db = await openDatabase();
  if (db) {
    await transact(DOCUMENT_STORE, "readwrite", store => store.put(doc));
  }
  writeFallback(DOC_FALLBACK_KEY, upsertFallback(DOC_FALLBACK_KEY, doc));
}

export async function deleteDocument(id: string): Promise<void> {
  const db = await openDatabase();
  if (db) {
    await transact(DOCUMENT_STORE, "readwrite", store => store.delete(id));
  }
  writeFallback(
    DOC_FALLBACK_KEY,
    readFallback<DocRecord>(DOC_FALLBACK_KEY).filter(doc => doc.id !== id),
  );
}

export async function listDecks(): Promise<DeckRecord[]> {
  const db = await openDatabase();
  if (db) {
    const decks = await transact<DeckRecord[]>(DECK_STORE, "readonly", store => store.getAll());
    if (decks) return decks.sort((a, b) => b.updatedAt - a.updatedAt);
  }
  return readFallback<DeckRecord>(DECK_FALLBACK_KEY).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getDeck(id: string): Promise<DeckRecord | undefined> {
  const db = await openDatabase();
  if (db) {
    const deck = await transact<DeckRecord | undefined>(DECK_STORE, "readonly", store =>
      store.get(id),
    );
    if (deck) return deck;
  }
  return readFallback<DeckRecord>(DECK_FALLBACK_KEY).find(deck => deck.id === id);
}

export async function saveDeck(deck: DeckRecord): Promise<void> {
  const db = await openDatabase();
  if (db) {
    await transact(DECK_STORE, "readwrite", store => store.put(deck));
  }
  writeFallback(
    DECK_FALLBACK_KEY,
    upsertFallback(DECK_FALLBACK_KEY, deck, DECK_FALLBACK_LIMIT),
  );
}

export async function deleteDeck(id: string): Promise<void> {
  const db = await openDatabase();
  if (db) {
    await transact(DECK_STORE, "readwrite", store => store.delete(id));
  }
  writeFallback(
    DECK_FALLBACK_KEY,
    readFallback<DeckRecord>(DECK_FALLBACK_KEY).filter(deck => deck.id !== id),
  );
}

export async function ensureInitialDocument(): Promise<DocRecord> {
  const docs = await listDocuments();
  if (docs.length > 0) return docs[0];
  const demo = createDemoDocument();
  await saveDocument(demo);
  return demo;
}

export async function storageEstimate() {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) {
    return { usage: 0, quota: 0 };
  }
  try {
    const estimate = await navigator.storage.estimate();
    return { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 };
  } catch {
    return { usage: 0, quota: 0 };
  }
}
