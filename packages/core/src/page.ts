import type { Orientation, PageMargins, PageSettings, PageSizeName } from "./types";

export const PAGE_PRESETS: Record<
  Exclude<PageSizeName, "Custom">,
  { label: string; width: number; height: number; note: string }
> = {
  A4: { label: "A4", width: 210, height: 297, note: "210 × 297 mm" },
  Letter: { label: "Letter", width: 215.9, height: 279.4, note: "8.5 × 11 in" },
  A3: { label: "A3", width: 297, height: 420, note: "297 × 420 mm" },
  Legal: { label: "Legal", width: 215.9, height: 355.6, note: "8.5 × 14 in" },
  B5: { label: "B5", width: 176, height: 250, note: "176 × 250 mm" },
};

export const MARGIN_PRESETS: { label: string; detail: string; value: PageMargins }[] = [
  {
    label: "常规",
    detail: "上下 2.54 · 左右 2.54 cm",
    value: { top: 25.4, right: 25.4, bottom: 25.4, left: 25.4 },
  },
  {
    label: "窄",
    detail: "四周 1.27 cm",
    value: { top: 12.7, right: 12.7, bottom: 12.7, left: 12.7 },
  },
  {
    label: "适中",
    detail: "上下 2.54 · 左右 1.91 cm",
    value: { top: 25.4, right: 19.1, bottom: 25.4, left: 19.1 },
  },
  {
    label: "宽",
    detail: "上下 2.54 · 左右 5.08 cm",
    value: { top: 25.4, right: 50.8, bottom: 25.4, left: 50.8 },
  },
];

export function dimensionsFor(size: Exclude<PageSizeName, "Custom">, orientation: Orientation) {
  const preset = PAGE_PRESETS[size];
  return orientation === "landscape"
    ? { width: preset.height, height: preset.width }
    : { width: preset.width, height: preset.height };
}

export function createDefaultPageSettings(): PageSettings {
  return {
    size: "A4",
    orientation: "portrait",
    width: 210,
    height: 297,
    margins: { top: 25.4, right: 25.4, bottom: 25.4, left: 25.4 },
    headerDistance: 12.7,
    footerDistance: 12.7,
    headerText: "",
    footerText: "",
    pageNumbers: true,
    pageNumberFormat: "page",
    differentFirstPage: false,
    firstPageHeader: "",
    firstPageFooter: "",
    defaultFont: "Aptos",
    defaultFontSize: 11,
    lineSpacing: 1.5,
  };
}

export function normalizePageSettings(input?: Partial<PageSettings> | null): PageSettings {
  const defaults = createDefaultPageSettings();
  if (!input) return defaults;

  const size = input.size && input.size in PAGE_PRESETS ? input.size : input.size === "Custom" ? "Custom" : "A4";
  const orientation = input.orientation === "landscape" ? "landscape" : "portrait";
  const preset = size === "Custom" ? null : dimensionsFor(size, orientation);
  const width = clamp(Number(input.width ?? preset?.width ?? defaults.width), 80, 1000);
  const height = clamp(Number(input.height ?? preset?.height ?? defaults.height), 80, 1000);

  return {
    ...defaults,
    ...input,
    size,
    orientation,
    width,
    height,
    margins: {
      top: clamp(Number(input.margins?.top ?? defaults.margins.top), 0, 120),
      right: clamp(Number(input.margins?.right ?? defaults.margins.right), 0, 120),
      bottom: clamp(Number(input.margins?.bottom ?? defaults.margins.bottom), 0, 120),
      left: clamp(Number(input.margins?.left ?? defaults.margins.left), 0, 120),
    },
    headerDistance: clamp(Number(input.headerDistance ?? defaults.headerDistance), 0, 100),
    footerDistance: clamp(Number(input.footerDistance ?? defaults.footerDistance), 0, 100),
    headerText: String(input.headerText ?? ""),
    footerText: String(input.footerText ?? ""),
    pageNumbers: Boolean(input.pageNumbers ?? defaults.pageNumbers),
    pageNumberFormat: input.pageNumberFormat === "pageOfTotal" ? "pageOfTotal" : "page",
    differentFirstPage: Boolean(input.differentFirstPage ?? defaults.differentFirstPage),
    firstPageHeader: String(input.firstPageHeader ?? ""),
    firstPageFooter: String(input.firstPageFooter ?? ""),
    defaultFont: String(input.defaultFont ?? defaults.defaultFont),
    defaultFontSize: clamp(Number(input.defaultFontSize ?? defaults.defaultFontSize), 6, 72),
    lineSpacing: clamp(Number(input.lineSpacing ?? defaults.lineSpacing), 0.8, 4),
  };
}

export function clamp(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function mmToTwips(mm: number) {
  return Math.round(mm * 56.6929133858);
}

export function twipsToMm(twips: number) {
  return Math.round((twips / 56.6929133858) * 10) / 10;
}

export function mmToPx(mm: number) {
  return (mm * 96) / 25.4;
}

export function ptToHalfPoints(pt: number) {
  return Math.round(pt * 2);
}

export function cssLengthToPt(value: string | null | undefined, fallback = 11) {
  if (!value) return fallback;
  const match = value.trim().match(/^(-?[\d.]+)\s*(px|pt|em|rem|cm|mm)?$/i);
  if (!match) return fallback;
  const amount = Number(match[1]);
  if (!Number.isFinite(amount)) return fallback;
  switch ((match[2] || "px").toLowerCase()) {
    case "pt":
      return amount;
    case "em":
    case "rem":
      return amount * 12;
    case "cm":
      return (amount * 96) / 2.54 / (96 / 72);
    case "mm":
      return (amount * 96) / 25.4 / (96 / 72);
    default:
      return (amount * 72) / 96;
  }
}

export function mmToCss(mm: number) {
  return `${mm}mm`;
}

export function pageLabel(page: PageSettings) {
  if (page.size === "Custom") {
    return `自定义 · ${Math.round(page.width)} × ${Math.round(page.height)} mm`;
  }
  return `${PAGE_PRESETS[page.size].label} · ${page.orientation === "portrait" ? "纵向" : "横向"}`;
}

export function formatPageNumber(page: PageSettings, current: number, total?: number) {
  if (page.pageNumberFormat === "pageOfTotal") {
    return `第 ${current} 页 / 共 ${total ?? "—"} 页`;
  }
  return `第 ${current} 页`;
}
