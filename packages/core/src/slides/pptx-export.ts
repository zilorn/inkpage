import type PptxGenJSType from "pptxgenjs";
import { sanitizeFileName } from "../utils";
import type { ExportResult } from "../types";
import { deckSizeInches } from "./layouts";
import { getDeckTheme } from "./themes";
import { resolveTextStyle, slideBackground } from "./typography";
import type { DeckRecord, Slide, SlideElement } from "./types";

type PptxGenJS = typeof PptxGenJSType;

const FONT_FALLBACK = "Manrope";

function hex(color: string | undefined, fallback: string): string {
  const value = (color || fallback).trim();
  if (value.startsWith("#")) {
    const raw = value.slice(1);
    if (raw.length === 3) return raw.split("").map(char => `${char}${char}`).join("");
    return raw.slice(0, 6);
  }
  const rgb = value.match(/^rgba?\(([^)]+)\)$/i);
  if (rgb) {
    const parts = rgb[1].split(",").slice(0, 3).map(part => Number.parseFloat(part));
    if (parts.length === 3 && parts.every(Number.isFinite)) {
      return parts
        .map(part => Math.max(0, Math.min(255, Math.round(part))).toString(16).padStart(2, "0"))
        .join("");
    }
  }
  return value;
}

function inchesFromPercent(percent: number, totalInches: number) {
  return (percent / 100) * totalInches;
}

function firstFontFamily(stack: string): string {
  // PPTX stores a concrete typeface, not a CSS stack. Take the first family
  // and fall back to a widely available sans-serif.
  const first = stack.split(",")[0]?.trim().replace(/^['"]|['"]$/g, "");
  // The bundled web font is "Manrope Variable"; PowerPoint knows "Manrope".
  if (first === "Manrope Variable") return "Manrope";
  return first || FONT_FALLBACK;
}

/**
 * Build a real OOXML presentation from the native deck model. The preview uses
 * the same model and typography, so what the user sees is what PowerPoint gets.
 */
export async function buildPptxBlob(deck: DeckRecord): Promise<Blob> {
  const module = await import("pptxgenjs");
  const PptxGenJS = module.default;
  const pptx = new PptxGenJS();
  const theme = getDeckTheme(deck.themeId);
  const { width, height } = deckSizeInches(deck.size);
  const layoutName = "INKPAGE_DECK";

  pptx.defineLayout({ name: layoutName, width, height });
  pptx.layout = layoutName;
  pptx.title = deck.title || "未命名演示";
  pptx.subject = "Inkpage 演示文稿";
  pptx.author = "Inkpage";
  pptx.company = "Inkpage";

  deck.slides.forEach((slide, index) => {
    addSlide(pptx, slide, deck, theme, width, height, index);
  });

  const blob = await pptx.write({ outputType: "blob" });
  return blob as Blob;
}

function addSlide(
  pptx: InstanceType<PptxGenJS>,
  slide: Slide,
  deck: DeckRecord,
  theme: ReturnType<typeof getDeckTheme>,
  width: number,
  height: number,
  index: number,
) {
  const generated = pptx.addSlide();
  const background = slideBackground(slide.background, theme);
  generated.background = background.image
    ? { data: background.image }
    : { color: hex(background.solid, theme.backgroundSolid) };

  for (const element of slide.elements) {
    if (element.kind === "text") {
      addText(generated, element, theme, width, height);
    } else if (element.kind === "image") {
      addImage(generated, element, width, height);
    } else if (element.kind === "shape") {
      addShape(pptx, generated, element, theme, width, height);
    }
  }

  if (deck.slideNumbers && index > 0) {
    generated.addText(String(index + 1).padStart(2, "0"), {
      x: inchesFromPercent(86, width),
      y: inchesFromPercent(92.5, height),
      w: inchesFromPercent(8, width),
      h: inchesFromPercent(4, height),
      align: "right",
      fontSize: 10,
      color: hex(theme.muted, "#6d7569"),
      fontFace: firstFontFamily(theme.bodyFont),
      margin: 0,
      valign: "middle",
      fit: "none",
    });
  }

  if (slide.notes?.trim()) generated.addNotes(slide.notes.trim());
}

function addText(
  slide: ReturnType<InstanceType<PptxGenJS>["addSlide"]>,
  element: SlideElement,
  theme: ReturnType<typeof getDeckTheme>,
  width: number,
  height: number,
) {
  const text = element.text?.trim();
  if (!text) return;
  const style = resolveTextStyle(element, theme);
  const lines = (element.text || "").split(/\r?\n/);
  const paragraphs = lines.map(line => {
    const empty = line.trim().length === 0;
    return {
      text: empty ? " " : line,
      options: {
        bullet: !empty && style.bullet ? { characterCode: "2022", indent: 18 } : false,
        breakLine: true,
        color: hex(style.color, theme.ink),
        fontFace: firstFontFamily(style.fontFamily),
        fontSize: style.fontSize,
        bold: style.fontWeight >= 600,
        italic: style.fontStyle === "italic",
        underline: style.textDecoration === "underline" ? { style: "sng" as const } : undefined,
        align: style.textAlign,
        charSpacing:
          style.letterSpacing !== 0 ? Number((style.letterSpacing * style.fontSize).toFixed(2)) : undefined,
      },
    };
  });

  slide.addText(paragraphs, {
    x: inchesFromPercent(element.x, width),
    y: inchesFromPercent(element.y, height),
    w: inchesFromPercent(element.w, width),
    h: inchesFromPercent(element.h, height),
    margin: 0,
    valign: style.verticalAlign,
    lineSpacingMultiple: Math.max(0.7, Math.min(3, style.lineHeight)),
    fit: "none",
    rotate: element.rotation ? -element.rotation : undefined,
  });
}

function addImage(
  slide: ReturnType<InstanceType<PptxGenJS>["addSlide"]>,
  element: SlideElement,
  width: number,
  height: number,
) {
  if (!element.src) return;
  const w = inchesFromPercent(element.w, width);
  const h = inchesFromPercent(element.h, height);
  slide.addImage({
    data: element.src,
    x: inchesFromPercent(element.x, width),
    y: inchesFromPercent(element.y, height),
    w,
    h,
    sizing: { type: element.fit === "contain" ? "contain" : "cover", w, h },
    altText: element.alt || "演示图片",
    rotate: element.rotation ? -element.rotation : undefined,
  });
}

function addShape(
  pptx: InstanceType<PptxGenJS>,
  slide: ReturnType<InstanceType<PptxGenJS>["addSlide"]>,
  element: SlideElement,
  theme: ReturnType<typeof getDeckTheme>,
  width: number,
  height: number,
) {
  const fill = element.tone
    ? element.tone === "accent"
      ? theme.accent
      : element.tone === "accentSoft"
        ? theme.accentSoft
        : element.tone === "muted"
          ? theme.muted
          : element.tone === "panel"
            ? theme.panel
            : theme.ink
    : element.fill;
  const transparency =
    element.opacity !== undefined ? Math.round((1 - Math.min(1, Math.max(0, element.opacity))) * 100) : undefined;
  const common = {
    x: inchesFromPercent(element.x, width),
    y: inchesFromPercent(element.y, height),
    w: inchesFromPercent(element.w, width),
    h: inchesFromPercent(element.h, height),
    rotate: element.rotation ? -element.rotation : undefined,
  };

  if (element.shape === "line") {
    slide.addShape(pptx.ShapeType.line, {
      ...common,
      line: {
        color: hex(element.stroke || fill || theme.ink, theme.ink),
        width: Math.max(0.5, element.strokeWidth || 1),
      },
    });
    return;
  }

  const shape =
    element.shape === "ellipse"
      ? pptx.ShapeType.ellipse
      : element.shape === "roundRect"
        ? pptx.ShapeType.roundRect
        : pptx.ShapeType.rect;

  slide.addShape(shape, {
    ...common,
    fill: fill ? { color: hex(fill, theme.accentSoft), transparency } : { color: "FFFFFF", transparency: 100 },
    line: element.stroke
      ? { color: hex(element.stroke, theme.ink), width: element.strokeWidth || 1 }
      : { color: hex(fill || theme.ink, theme.ink), width: 0 },
  });
}

export async function exportPptxFile(deck: DeckRecord): Promise<ExportResult> {
  const blob = await buildPptxBlob(deck);
  return {
    blob,
    fileName: `${sanitizeFileName(deck.title, "未命名演示")}.pptx`,
  };
}
