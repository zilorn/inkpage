import type { PageSettings } from "./types";
import { exportDocxFile, buildLegacyDocFile } from "./docx-export";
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
