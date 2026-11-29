import { onMount } from "solid-js";
import type { DocumentTemplate } from "@inkpage/core";
import { createBlankDocument, createTemplateDocument } from "@inkpage/core";
import { importWordFile } from "@inkpage/core";
import type { DocRecord } from "@inkpage/core";
import { normalizePageSettings } from "@inkpage/core";
import { makeId } from "@inkpage/core";
import {
  createStoredDocument,
  documents,
  duplicateStoredDocument,
  error,
  loadDocuments,
  loading,
  removeStoredDocument,
  upsertStoredDocument,
} from "../stores/documents";

export function useDocumentLibrary(options: { autoLoad?: boolean } = {}) {
  onMount(() => {
    if (options.autoLoad !== false) void loadDocuments();
  });

  async function createBlank() {
    const doc = createBlankDocument();
    await upsertStoredDocument(doc);
    return doc;
  }

  async function createFromTemplate(template: DocumentTemplate) {
    const doc = createTemplateDocument(template);
    await upsertStoredDocument(doc);
    return doc;
  }

  async function importFile(file: File) {
    const result = await importWordFile(file);
    const now = Date.now();
    const doc: DocRecord = {
      id: makeId("doc"),
      title: result.title.trim() || "导入的文档",
      html: result.html,
      page: normalizePageSettings(result.page),
      source: result.source,
      createdAt: now,
      updatedAt: now,
      version: 1,
    };
    await upsertStoredDocument(doc);
    return { doc, messages: result.messages };
  }

  async function createCustom(input: { title: string; html: string; page: DocRecord["page"] }) {
    return createStoredDocument({ ...input, source: "native" });
  }

  async function rename(doc: DocRecord, title: string) {
    const nextTitle = title.trim() || "无标题文档";
    const next: DocRecord = { ...doc, title: nextTitle, updatedAt: Date.now() };
    await upsertStoredDocument(next);
    return next;
  }

  async function duplicate(doc: DocRecord) {
    return duplicateStoredDocument(doc);
  }

  async function remove(id: string) {
    await removeStoredDocument(id);
  }

  async function refresh() {
    await loadDocuments();
  }

  return {
    documents,
    loading,
    error,
    refresh,
    createBlank,
    createFromTemplate,
    createCustom,
    importFile,
    rename,
    duplicate,
    remove,
  };
}
