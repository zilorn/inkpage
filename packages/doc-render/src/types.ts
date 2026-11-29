import type { PageSettings } from "@inkpage/core";

export interface PreviewSnapshot {
  html: string;
  page: PageSettings;
  title: string;
  key: number;
}
