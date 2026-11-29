/**
 * Presentation model. A deck is the slide-editor counterpart of `DocRecord`:
 * slide geometry is stored in points on a fixed coordinate system (the deck's
 * `size`), so rendering, thumbnails, print and PPTX export all share it.
 */

export type SlideSizePreset = "wide" | "standard" | "custom";

export interface SlideSize {
  preset: SlideSizePreset;
  /** Slide width in points. */
  width: number;
  /** Slide height in points. */
  height: number;
}

export const SLIDE_SIZE_PRESETS: Record<
  Exclude<SlideSizePreset, "custom">,
  { label: string; note: string; width: number; height: number }
> = {
  wide: { label: "16:9 宽屏", note: "960 × 540 pt", width: 960, height: 540 },
  standard: { label: "4:3 标准", note: "720 × 540 pt", width: 720, height: 540 },
};

export function normalizeSlideSize(input?: Partial<SlideSize> | null): SlideSize {
  if (!input || input.preset === "custom") {
    const width = clampNumber(Number(input?.width ?? SLIDE_SIZE_PRESETS.wide.width), 320, 2400);
    const height = clampNumber(Number(input?.height ?? SLIDE_SIZE_PRESETS.wide.height), 240, 1800);
    if (width === SLIDE_SIZE_PRESETS.wide.width && height === SLIDE_SIZE_PRESETS.wide.height) {
      return { preset: "wide", width, height };
    }
    if (width === SLIDE_SIZE_PRESETS.standard.width && height === SLIDE_SIZE_PRESETS.standard.height) {
      return { preset: "standard", width, height };
    }
    return { preset: "custom", width, height };
  }
  const preset = input.preset === "standard" ? "standard" : "wide";
  const definition = SLIDE_SIZE_PRESETS[preset];
  return { preset, width: definition.width, height: definition.height };
}

export interface DeckTheme {
  id: string;
  name: string;
  description: string;
  mode: "light" | "dark";
  /** CSS background used by the renderer. */
  background: string;
  /** Solid approximation used for PPTX slide backgrounds. */
  backgroundSolid: string;
  ink: string;
  muted: string;
  accent: string;
  accentSoft: string;
  panel: string;
  headingFont: string;
  bodyFont: string;
}

export type SlideLayoutId =
  | "title"
  | "title-content"
  | "section"
  | "two-content"
  | "quote"
  | "blank";

export type SlideTextRole =
  | "title"
  | "subtitle"
  | "body"
  | "body-alt"
  | "quote"
  | "caption"
  | "label"
  | "number"
  | "custom";

export type SlideTextAlign = "left" | "center" | "right";
export type SlideVerticalAlign = "top" | "middle" | "bottom";
export type SlideShapeKind = "rect" | "roundRect" | "ellipse" | "line";
export type SlideTone = "ink" | "muted" | "accent" | "accentSoft" | "panel";

/**
 * One absolutely positioned object on a slide. Positions and sizes are
 * percentages of the slide, so a deck keeps its layout when the size changes.
 */
export interface SlideElement {
  id: string;
  kind: "text" | "image" | "shape";
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;

  // text
  role?: SlideTextRole;
  /** Plain text. `\n` separates paragraphs; bullet lines start with the marker. */
  text?: string;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  color?: string;
  fontFamily?: string;
  align?: SlideTextAlign;
  valign?: SlideVerticalAlign;
  bullet?: boolean;
  lineHeight?: number;
  /** Letter spacing in em. */
  letterSpacing?: number;

  // image
  src?: string;
  alt?: string;
  fit?: "cover" | "contain";

  // shape
  shape?: SlideShapeKind;
  fill?: string;
  tone?: SlideTone;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;

  /** Layout decoration: rendered but not selectable or editable. */
  locked?: boolean;
}

export type SlideBackground =
  | { type: "theme" }
  | { type: "color"; color: string }
  | { type: "gradient"; from: string; to: string; angle?: number }
  | { type: "image"; src: string; overlay?: string };

export interface Slide {
  id: string;
  layout: SlideLayoutId;
  elements: SlideElement[];
  background: SlideBackground;
  notes?: string;
}

export type DeckSource = "native" | "pptx" | "template";

export interface DeckRecord {
  id: string;
  title: string;
  slides: Slide[];
  size: SlideSize;
  themeId: string;
  /** Render a page number on every slide except the first. */
  slideNumbers: boolean;
  createdAt: number;
  updatedAt: number;
  source: DeckSource;
  version: 1;
}

export interface DeckImportResult {
  title: string;
  slides: Slide[];
  size: SlideSize;
  themeId: string;
  slideNumbers: boolean;
  messages: string[];
  source: Extract<DeckSource, "pptx">;
}

export interface DeckTemplateSlide {
  layout: SlideLayoutId;
  texts?: Partial<Record<SlideTextRole, string>>;
  notes?: string;
}

export interface DeckTemplate {
  id: string;
  name: string;
  description: string;
  title: string;
  themeId: string;
  slides: DeckTemplateSlide[];
}

function clampNumber(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}
