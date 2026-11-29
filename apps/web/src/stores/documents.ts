import { createSignal } from "solid-js";
import type { DocRecord, DocumentSource } from "@inkpage/core";
import { createDemoDocument } from "@inkpage/core";
import {
  deleteDocument as deletePersistedDocument,
  listDocuments,
  saveDocument as persistDocument,
} from "@inkpage/core";
import { makeId } from "@inkpage/core";

const SEED_KEY = "inkpage.seeded";
const [documents, setDocuments] = createSignal<DocRecord[]>([]);
const [loading, setLoading] = createSignal(true);
const [error, setError] = createSignal<string | null>(null);

let loadPromise: Promise<void> | null = null;

function sortDocuments(docs: DocRecord[]) {
  return [...docs].sort((a, b) => b.updatedAt - a.updatedAt);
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

export async function loadDocuments() {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    setLoading(true);
    setError(null);
    try {
      let docs = await listDocuments();
      if (docs.length === 0 && !hasSeeded()) {
        const demo = createDemoDocument();
        await persistDocument(demo);
        markSeeded();
        docs = [demo];
      }
      setDocuments(sortDocuments(docs));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "无法读取本地文档库。");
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

export async function upsertStoredDocument(doc: DocRecord) {
  await persistDocument(doc);
  markSeeded();
  setDocuments(current => sortDocuments([doc, ...current.filter(item => item.id !== doc.id)]));
}

export async function removeStoredDocument(id: string) {
  await deletePersistedDocument(id);
  setDocuments(current => current.filter(item => item.id !== id));
}

export async function duplicateStoredDocument(doc: DocRecord): Promise<DocRecord> {
  const now = Date.now();
  const copy: DocRecord = {
    ...doc,
    id: makeId("doc"),
    title: `${doc.title} 副本`,
    createdAt: now,
    updatedAt: now,
  };
  await upsertStoredDocument(copy);
  return copy;
}

export async function createStoredDocument(input: {
  title: string;
  html: string;
  page: DocRecord["page"];
  source: DocumentSource;
}): Promise<DocRecord> {
  const now = Date.now();
  const doc: DocRecord = {
    id: makeId("doc"),
    title: input.title,
    html: input.html,
    page: input.page,
    source: input.source,
    createdAt: now,
    updatedAt: now,
    version: 1,
  };
  await upsertStoredDocument(doc);
  return doc;
}

export { documents, loading, error };
