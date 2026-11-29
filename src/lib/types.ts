export type PageSizeName = "A4" | "Letter" | "A3" | "Legal" | "B5" | "Custom";

export type Orientation = "portrait" | "landscape";

export interface PageMargins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface PageSettings {
  size: PageSizeName;
  orientation: Orientation;
  /** Actual page width in millimetres, in the current orientation. */
  width: number;
  /** Actual page height in millimetres, in the current orientation. */
  height: number;
  margins: PageMargins;
  headerDistance: number;
  footerDistance: number;
  headerText: string;
  footerText: string;
  pageNumbers: boolean;
  pageNumberFormat: "page" | "pageOfTotal";
  differentFirstPage: boolean;
  firstPageHeader: string;
  firstPageFooter: string;
  defaultFont: string;
  defaultFontSize: number;
  lineSpacing: number;
}

export type DocumentSource = "native" | "docx" | "doc" | "template";

export interface DocRecord {
  id: string;
  title: string;
  html: string;
  page: PageSettings;
  createdAt: number;
  updatedAt: number;
  source: DocumentSource;
  version: 1;
}

export interface ImportResult {
  html: string;
  title: string;
  page: PageSettings;
  messages: string[];
  source: Exclude<DocumentSource, "native" | "template">;
}

export interface ExportResult {
  blob: Blob;
  fileName: string;
}

export type ThemeMode = "light" | "dark";

export type ViewMode = "edit" | "preview";

export type TabId = "home" | "insert" | "layout" | "review" | "view";

export interface ToastMessage {
  id: number;
  tone: "success" | "error" | "info" | "warning";
  title: string;
  detail?: string;
}

export interface PreviewSnapshot {
  html: string;
  page: PageSettings;
  title: string;
  key: number;
}
