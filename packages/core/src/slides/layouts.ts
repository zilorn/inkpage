import { makeId } from "../utils";
import type {
  DeckRecord,
  Slide,
  SlideBackground,
  SlideElement,
  SlideLayoutId,
  SlideShapeKind,
  SlideSize,
  SlideTextRole,
} from "./types";
import { normalizeSlideSize } from "./types";

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const SLIDE_LAYOUTS: { id: SlideLayoutId; name: string; description: string }[] = [
  { id: "title", name: "标题页", description: "标题、副标题与一条强调线" },
  { id: "title-content", name: "标题与正文", description: "一页一个观点，正文支持项目符号" },
  { id: "section", name: "章节页", description: "为叙事分段，留出呼吸感" },
  { id: "two-content", name: "双栏对比", description: "并列两组要点，适合对比与清单" },
  { id: "quote", name: "金句页", description: "放大一句判断或引用" },
  { id: "blank", name: "空白页", description: "从零开始自由摆放" },
];

export function layoutName(layout: SlideLayoutId) {
  return SLIDE_LAYOUTS.find(item => item.id === layout)?.name || "空白页";
}

function textElement(role: SlideTextRole, box: Box, extra: Partial<SlideElement> = {}): SlideElement {
  return {
    id: makeId("el"),
    kind: "text",
    ...box,
    role,
    text: "",
    ...extra,
  };
}

function shapeElement(
  shape: SlideElement["shape"],
  box: Box,
  extra: Partial<SlideElement> = {},
): SlideElement {
  return {
    id: makeId("el"),
    kind: "shape",
    shape,
    ...box,
    locked: true,
    ...extra,
  };
}

/** Build the decorative and text scaffolding for a layout. */
export function createSlideElements(layout: SlideLayoutId): SlideElement[] {
  switch (layout) {
    case "title":
      return [
        shapeElement("ellipse", { x: 76, y: -9, w: 34, h: 34 }, { tone: "accentSoft", opacity: 0.7 }),
        shapeElement("rect", { x: 7.2, y: 0, w: 0.32, h: 100 }, { tone: "accent", opacity: 0.45 }),
        textElement("label", { x: 7.2, y: 11, w: 58, h: 4.4 }, { letterSpacing: 0.16 }),
        textElement("title", { x: 7.2, y: 30, w: 72, h: 23 }, { fontSize: 54 }),
        textElement("subtitle", { x: 7.2, y: 55.5, w: 60, h: 13 }),
        shapeElement("rect", { x: 7.2, y: 71.5, w: 6.4, h: 0.5 }, { tone: "accent" }),
        textElement("caption", { x: 7.2, y: 88, w: 52, h: 4.5 }, { fontSize: 11 }),
      ];
    case "title-content":
      return [
        shapeElement("ellipse", { x: 82, y: -12, w: 28, h: 28 }, { tone: "accentSoft", opacity: 0.5 }),
        textElement("label", { x: 7.2, y: 8.5, w: 52, h: 4 }),
        textElement("title", { x: 7.2, y: 14, w: 78, h: 11.5 }, { fontSize: 32 }),
        shapeElement("rect", { x: 7.2, y: 27, w: 5.6, h: 0.44 }, { tone: "accent" }),
        textElement("body", { x: 7.2, y: 32.5, w: 78, h: 52 }, { bullet: true }),
        shapeElement("rect", { x: 7.2, y: 91.5, w: 85.6, h: 0.1 }, { tone: "ink", opacity: 0.12 }),
        textElement("caption", { x: 7.2, y: 93.5, w: 62, h: 4 }, { fontSize: 10.5 }),
      ];
    case "section":
      return [
        shapeElement("ellipse", { x: 74, y: 54, w: 36, h: 36 }, { tone: "accentSoft", opacity: 0.6 }),
        textElement("label", { x: 7.2, y: 33, w: 52, h: 4 }),
        shapeElement("rect", { x: 7.2, y: 38.5, w: 6, h: 0.46 }, { tone: "accent" }),
        textElement("title", { x: 7.2, y: 42.5, w: 80, h: 14 }, { fontSize: 46, valign: "top" }),
        textElement("subtitle", { x: 7.2, y: 58.5, w: 58, h: 8 }),
      ];
    case "two-content":
      return [
        shapeElement("ellipse", { x: -10, y: 72, w: 28, h: 28 }, { tone: "accentSoft", opacity: 0.55 }),
        textElement("label", { x: 7.2, y: 8.5, w: 52, h: 4 }),
        textElement("title", { x: 7.2, y: 14, w: 78, h: 11 }, { fontSize: 31 }),
        shapeElement("rect", { x: 7.2, y: 26.5, w: 5.6, h: 0.44 }, { tone: "accent" }),
        textElement("body", { x: 7.2, y: 31.5, w: 38, h: 51 }, { bullet: true, fontSize: 18 }),
        textElement("body-alt", { x: 54.8, y: 31.5, w: 38, h: 51 }, { bullet: true, fontSize: 18 }),
        shapeElement("rect", { x: 49.4, y: 31.5, w: 0.12, h: 51 }, { tone: "ink", opacity: 0.16 }),
      ];
    case "quote":
      return [
        shapeElement("rect", { x: 47, y: 24, w: 6, h: 0.46 }, { tone: "accent" }),
        textElement("quote", { x: 10, y: 30, w: 80, h: 32 }, { fontSize: 30 }),
        textElement("caption", { x: 10, y: 66, w: 80, h: 6 }, { align: "center" }),
      ];
    case "blank":
    default:
      return [];
  }
}

export function createSlide(layout: SlideLayoutId = "title-content"): Slide {
  return {
    id: makeId("slide"),
    layout,
    elements: createSlideElements(layout),
    background: { type: "theme" },
  };
}

/**
 * Switch a slide to another layout without losing the user's content: matching
 * roles carry their text across, while custom text boxes, images and shapes
 * stay where they are.
 */
export function applyLayout(slide: Slide, layout: SlideLayoutId): Slide {
  const nextElements = createSlideElements(layout);
  const previous = slide.elements.filter(element => !element.locked);

  for (const element of nextElements) {
    if (element.kind !== "text" || !element.role) continue;
    const source = previous.find(
      item => item.kind === "text" && item.role === element.role && item.text?.trim(),
    );
    if (!source) continue;
    element.text = source.text;
    if (source.color) element.color = source.color;
    if (source.bold !== undefined) element.bold = source.bold;
    if (source.italic !== undefined) element.italic = source.italic;
    if (source.underline !== undefined) element.underline = source.underline;
  }

  // Layout scaffolding is replaced; free-form objects and custom text boxes
  // (the shape .pptx imports produce) are preserved on top.
  const custom = previous.filter(
    element => element.kind !== "text" || element.role === "custom",
  );

  // A layout that has no slot for a role (for example a body on a quote page)
  // must not silently delete the user's words. Keep them as free text so the
  // content survives; the user can move or remove it.
  const represented = new Set(
    nextElements
      .filter(element => element.kind === "text" && element.role)
      .map(element => element.role),
  );
  const rescued = previous
    .filter(
      element =>
        element.kind === "text" &&
        element.role !== "custom" &&
        Boolean(element.text?.trim()) &&
        !represented.has(element.role),
    )
    .map(element => ({ ...element, role: "custom" as const }));

  return {
    ...slide,
    layout,
    elements: [...nextElements, ...custom, ...rescued],
  };
}

export function createTextElement(overrides: Partial<SlideElement> = {}): SlideElement {
  return {
    id: makeId("el"),
    kind: "text",
    role: "custom",
    text: "",
    x: 20,
    y: 44,
    w: 40,
    h: 14,
    fontSize: 22,
    ...overrides,
  };
}

export function createImageElement(
  src: string,
  overrides: Partial<SlideElement> = {},
): SlideElement {
  return {
    id: makeId("el"),
    kind: "image",
    src,
    x: 22,
    y: 20,
    w: 40,
    h: 40,
    fit: "cover",
    ...overrides,
  };
}

export function createShapeElement(
  shape: SlideShapeKind = "rect",
  overrides: Partial<SlideElement> = {},
): SlideElement {
  const line = shape === "line";
  return {
    id: makeId("el"),
    kind: "shape",
    shape,
    x: line ? 28 : 37,
    y: line ? 49 : 40,
    w: line ? 44 : 26,
    h: line ? 0.8 : 18,
    tone: "accent",
    ...overrides,
  };
}

export function updateSlideElement(slide: Slide, id: string, patch: Partial<SlideElement>): Slide {
  return {
    ...slide,
    elements: slide.elements.map(element =>
      element.id === id ? { ...element, ...patch } : element,
    ),
  };
}

export function removeSlideElement(slide: Slide, id: string): Slide {
  return { ...slide, elements: slide.elements.filter(element => element.id !== id) };
}

export function setSlideBackground(slide: Slide, background: SlideBackground): Slide {
  return { ...slide, background };
}

export function clampElementGeometry(element: SlideElement): SlideElement {
  // Shapes include hairline rules; keep their minimum far below a text box so
  // the layout's 0.1%-wide dividers survive a save/load round trip.
  const minWidth = element.kind === "shape" ? 0.05 : 2;
  const minHeight = element.kind === "shape" ? 0.05 : 1;
  const w = clamp(element.w, minWidth, 100);
  const h = clamp(element.h, minHeight, 100);
  return {
    ...element,
    w,
    h,
    x: clamp(element.x, 0, 100 - w),
    y: clamp(element.y, 0, 100 - h),
  };
}

function clamp(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function normalizeSlide(slide: Slide, fallbackLayout: SlideLayoutId = "blank"): Slide {
  return {
    ...slide,
    id: slide.id || makeId("slide"),
    layout: slide.layout || fallbackLayout,
    background: slide.background || { type: "theme" },
    elements: (slide.elements || []).map(element => {
      const normalized = clampElementGeometry({
        ...element,
        id: element.id || makeId("el"),
        kind: element.kind || "text",
      });
      if (normalized.kind === "text" && normalized.text === undefined) normalized.text = "";
      return normalized;
    }),
  };
}

export function normalizeDeckRecord(deck: DeckRecord): DeckRecord {
  return {
    ...deck,
    title: deck.title?.trim() || "未命名演示",
    size: normalizeSlideSize(deck.size),
    themeId: deck.themeId || "ink",
    slideNumbers: deck.slideNumbers ?? true,
    source: deck.source || "native",
    slides:
      deck.slides && deck.slides.length > 0
        ? deck.slides.map(slide => normalizeSlide(slide))
        : [createSlide("title")],
    version: 1,
  };
}

export function deckSizeInches(size: SlideSize) {
  return { width: size.width / 72, height: size.height / 72 };
}
