import type { PageSettings } from "./types";
import type { DeckRecord } from "./slides/types";
import { exportDocxFile, buildLegacyDocFile } from "./docx-export";
import { exportPptxFile } from "./slides/pptx-export";
import { downloadBlob } from "./utils";

export interface ExportDocumentOptions {
  html: string;
  page: PageSettings;
  title: string;
  author?: string;
}

export async function downloadDocx(options: ExportDocumentOptions) {
  const result = await exportDocxFile(options);
  downloadBlob(result.blob, result.fileName);
  return result.fileName;
}

export function downloadLegacyDoc(options: ExportDocumentOptions) {
  const result = buildLegacyDocFile(options);
  downloadBlob(result.blob, result.fileName);
  return result.fileName;
}

export async function downloadPptx(deck: DeckRecord) {
  const result = await exportPptxFile(deck);
  downloadBlob(result.blob, result.fileName);
  return result.fileName;
}
