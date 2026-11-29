import type { DocRecord } from "./types";
import { createDemoDocument } from "./demo";

const DB_NAME = "inkpage";
const DB_VERSION = 1;
const STORE = "documents";
const FALLBACK_KEY = "inkpage.documents.v1";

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
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });

  return databasePromise;
}

function readFallback(): DocRecord[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(FALLBACK_KEY) || "[]") as DocRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeFallback(docs: DocRecord[]) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(docs));
  } catch {
    // IndexedDB is the primary store. The small fallback simply gives up when
    // a document with embedded images exceeds localStorage's quota.
  }
}

function upsertFallback(doc: DocRecord) {
  const docs = readFallback().filter(item => item.id !== doc.id);
  docs.unshift(doc);
  return docs.slice(0, 12);
}

async function transact<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T | null> {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise<T | null>(resolve => {
    try {
      const tx = db.transaction(STORE, mode);
      const request = run(tx.objectStore(STORE));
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
    const docs = await transact<DocRecord[]>("readonly", store => store.getAll());
    if (docs) return docs.sort((a, b) => b.updatedAt - a.updatedAt);
  }
  return readFallback().sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getDocument(id: string): Promise<DocRecord | undefined> {
  const db = await openDatabase();
  if (db) {
    const doc = await transact<DocRecord | undefined>("readonly", store => store.get(id));
    if (doc) return doc;
  }
  return readFallback().find(doc => doc.id === id);
}

export async function saveDocument(doc: DocRecord): Promise<void> {
  const db = await openDatabase();
  if (db) {
    await transact("readwrite", store => store.put(doc));
  }
  writeFallback(upsertFallback(doc));
}

export async function deleteDocument(id: string): Promise<void> {
  const db = await openDatabase();
  if (db) {
    await transact("readwrite", store => store.delete(id));
  }
  writeFallback(readFallback().filter(doc => doc.id !== id));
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
