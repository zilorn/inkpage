import JSZip from "jszip";
import { makeId } from "../utils";
import { normalizeSlide } from "./layouts";
import type {
  DeckImportResult,
  Slide,
  SlideBackground,
  SlideElement,
  SlideSize,
  SlideTextAlign,
  SlideVerticalAlign,
} from "./types";
import { normalizeSlideSize } from "./types";

const MAX_FILE_BYTES = 60 * 1024 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_EMBEDDED_IMAGE_BYTES = 24 * 1024 * 1024;
const EMU_PER_POINT = 12700;

interface Transform {
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
}

interface ThemeInfo {
  colors: Map<string, string>;
  majorFont?: string;
  minorFont?: string;
}

interface ImportContext {
  zip: JSZip;
  size: SlideSize;
  theme: ThemeInfo;
  relationships: Map<string, string>;
  messages: Set<string>;
  embeddedImageBytes: number;
  images: Map<string, string | null>;
}

/**
 * Read a `.pptx` into the native deck model. This is a semantic import, not a
 * pixel-perfect reconstruction: text boxes, images, tables, groups and slide
 * backgrounds are preserved; effects, charts, SmartArt and legacy EMF/WMF art
 * are reported as simplified.
 */
export async function importPptxFile(file: File): Promise<DeckImportResult> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".ppt") && !lower.endsWith(".pptx") && !lower.endsWith(".pptm")) {
    throw new Error("旧版二进制 .ppt 暂不支持，请先在 PowerPoint 中另存为 .pptx。");
  }
  if (!/\.(pptx|pptm)$/i.test(file.name)) {
    throw new Error("请选择 .pptx 文件。");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("演示文稿超过 60 MB，浏览器内解析可能失败。");
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(await file.arrayBuffer());
  } catch {
    throw new Error("无法解压这份演示文稿，文件可能已损坏。");
  }

  const presentation = zip.file("ppt/presentation.xml");
  if (!presentation) throw new Error("这不是有效的 PowerPoint 演示文稿。");

  const messages = new Set<string>();
  const presentationXml = await readXml(presentation);
  const size = readSlideSize(presentationXml);
  const theme = await readTheme(zip);
  const relationships = await readRelationships(zip, "ppt/presentation.xml");
  const slidePaths = readSlideOrder(presentationXml, relationships);
  if (slidePaths.length === 0) throw new Error("演示文稿里没有可读取的幻灯片。");

  const context: ImportContext = {
    zip,
    size,
    theme,
    relationships,
    messages,
    embeddedImageBytes: 0,
    images: new Map(),
  };

  const slides: Slide[] = [];
  for (const [index, path] of slidePaths.entries()) {
    const entry = zip.file(path);
    if (!entry) continue;
    try {
      slides.push(await readSlide(context, path, index));
    } catch {
      messages.add(`第 ${index + 1} 页解析失败，已跳过。`);
    }
  }
  if (slides.length === 0) throw new Error("没有读取到任何幻灯片内容。");

  const title = (await readCoreTitle(zip)) || file.name.replace(/\.(pptx|pptm)$/i, "").trim() || "导入的演示";
  const themeId = themeForSlides(slides);

  for (const slide of slides) {
    const base = backgroundBaseColor(slide.background);
    if (!base) continue;
    // Imported decks carry per-slide backgrounds and a single deck theme, so
    // every run without an explicit color needs a readable per-slide default.
    const dark = isDarkColor(base);
    for (const element of slide.elements) {
      if (element.kind !== "text" || element.color) continue;
      if (dark) {
        element.color =
          element.role === "label"
            ? "#9FD3B4"
            : element.role === "subtitle" || element.role === "caption"
              ? "#B8C4B8"
              : "#F2F6ED";
      } else {
        element.color =
          element.role === "label"
            ? "#22644E"
            : element.role === "subtitle" || element.role === "caption"
              ? "#6D7569"
              : "#1F2821";
      }
    }
  }

  return {
    title,
    slides: slides.map(slide => normalizeSlide(slide, "blank")),
    size,
    themeId,
    slideNumbers: false,
    messages: [...messages],
    source: "pptx",
  };
}

async function readXml(entry: JSZip.JSZipObject): Promise<Document> {
  const text = await entry.async("text");
  const document = new DOMParser().parseFromString(text, "application/xml");
  if (document.getElementsByTagName("parsererror").length > 0) {
    throw new Error("OOXML 解析失败。");
  }
  return document;
}

function nodes(root: Document | Element, localName: string): Element[] {
  return Array.from(root.getElementsByTagName("*")).filter(node => node.localName === localName);
}

function child(element: Element | undefined, localName: string): Element | undefined {
  if (!element) return undefined;
  return Array.from(element.children).find(node => node.localName === localName);
}

function children(element: Element | undefined, localName: string): Element[] {
  if (!element) return [];
  return Array.from(element.children).filter(node => node.localName === localName);
}

function attrLocal(element: Element | undefined, localName: string): string | null {
  if (!element) return null;
  for (const attribute of Array.from(element.attributes)) {
    if (attribute.localName === localName) return attribute.value;
  }
  return null;
}

function readSlideSize(document: Document): SlideSize {
  const sizeElement = nodes(document, "sldSz")[0];
  if (!sizeElement) return normalizeSlideSize({ preset: "wide" });
  const cx = Number(sizeElement.getAttribute("cx") || 0);
  const cy = Number(sizeElement.getAttribute("cy") || 0);
  if (!cx || !cy) return normalizeSlideSize({ preset: "wide" });
  return normalizeSlideSize({
    preset: "custom",
    width: Math.round(cx / EMU_PER_POINT),
    height: Math.round(cy / EMU_PER_POINT),
  });
}

function readSlideOrder(document: Document, relationships: Map<string, string>): string[] {
  const order: string[] = [];
  const relationshipsNs = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  for (const slideId of nodes(document, "sldId")) {
    // `p:sldId` carries both a numeric `id` and the `r:id` relationship. The
    // relationship map is keyed by the latter.
    const relationshipId =
      slideId.getAttributeNS(relationshipsNs, "id") || attrLocal(slideId, "id");
    if (!relationshipId) continue;
    const target = relationships.get(relationshipId);
    if (target) order.push(target);
  }
  return order;
}

async function readRelationships(zip: JSZip, partPath: string): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const relsPath = relationshipsPathFor(partPath);
  const entry = zip.file(relsPath);
  if (!entry) return map;
  const document = await readXml(entry);
  for (const relationship of nodes(document, "Relationship")) {
    const id = relationship.getAttribute("Id");
    const target = relationship.getAttribute("Target");
    const type = relationship.getAttribute("Type") || "";
    if (!id || !target) continue;
    if (type.endsWith("/slide") || type.endsWith("/notesSlide") || type.endsWith("/image") || type.endsWith("/theme")) {
      map.set(id, resolvePartPath(partPath, target));
    }
  }
  return map;
}

function relationshipsPathFor(partPath: string): string {
  const slash = partPath.lastIndexOf("/");
  const directory = slash === -1 ? "" : partPath.slice(0, slash);
  const name = slash === -1 ? partPath : partPath.slice(slash + 1);
  return `${directory}/_rels/${name}.rels`;
}

function resolvePartPath(basePart: string, target: string): string {
  if (target.startsWith("/")) return target.slice(1);
  const slash = basePart.lastIndexOf("/");
  const baseDirectory = slash === -1 ? "" : basePart.slice(0, slash);
  const segments = `${baseDirectory}/${target}`.split("/");
  const resolved: string[] = [];
  for (const segment of segments) {
    if (!segment || segment === ".") continue;
    if (segment === "..") resolved.pop();
    else resolved.push(segment);
  }
  return resolved.join("/");
}

async function readCoreTitle(zip: JSZip): Promise<string | null> {
  const entry = zip.file("docProps/core.xml");
  if (!entry) return null;
  try {
    const document = await readXml(entry);
    const title = nodes(document, "title")[0]?.textContent?.trim();
    return title || null;
  } catch {
    return null;
  }
}

async function readTheme(zip: JSZip): Promise<ThemeInfo> {
  const info: ThemeInfo = { colors: new Map() };
  const path = ["ppt/theme/theme1.xml", "ppt/theme/theme2.xml", "ppt/theme/theme3.xml"].find(
    candidate => zip.file(candidate),
  );
  if (!path) return info;
  try {
    const document = await readXml(zip.file(path)!);
    const scheme = nodes(document, "clrScheme")[0];
    if (scheme) {
      for (const slot of Array.from(scheme.children)) {
        const srgb = child(slot, "srgbClr");
        const sys = child(slot, "sysClr");
        const value = srgb?.getAttribute("val") || sys?.getAttribute("lastClr");
        if (slot.localName && value) info.colors.set(slot.localName, `#${value}`);
      }
    }
    const fonts = nodes(document, "fontScheme")[0];
    info.majorFont = firstTypeface(child(child(fonts, "majorFont"), "latin"));
    info.minorFont = firstTypeface(child(child(fonts, "minorFont"), "latin"));
  } catch {
    // A missing theme only costs color fidelity.
  }
  return info;
}

function firstTypeface(element: Element | undefined): string | undefined {
  const typeface = element?.getAttribute("typeface")?.trim();
  if (!typeface || typeface.startsWith("+")) return undefined;
  return typeface;
}

async function readSlide(context: ImportContext, path: string, index: number): Promise<Slide> {
  const document = await readXml(context.zip.file(path)!);
  const relationships = await readRelationships(context.zip, path);
  // Geometry is in EMU; the root transform maps EMU to EMU (identity). Group
  // transforms compose their own child-space ratios on top of this.
  const scaleX = 1;
  const scaleY = 1;
  const elements: SlideElement[] = [];

  const collect = async (container: Element, transform: Transform) => {
    for (const node of Array.from(container.children)) {
      const name = node.localName;
      if (name === "sp") {
        const element = await readShape(context, node, transform, relationships);
        if (element) elements.push(element);
      } else if (name === "pic") {
        const element = await readPicture(context, node, transform, relationships);
        if (element) elements.push(element);
      } else if (name === "graphicFrame") {
        const element = readTable(context, node, transform);
        if (element) elements.push(element);
        else if (nodes(node, "chart").length > 0) {
          context.messages.add("图表对象无法在浏览器内重建，已跳过。");
        } else if (nodes(node, "relIds").length > 0) {
          context.messages.add("SmartArt 图形无法在浏览器内重建，已跳过。");
        }
      } else if (name === "grpSp") {
        const group = child(node, "grpSpPr");
        const xfrm = child(group, "xfrm");
        const off = child(xfrm, "off");
        const ext = child(xfrm, "ext");
        const chOff = child(xfrm, "chOff");
        const chExt = child(xfrm, "chExt");
        const ratioX = ratio(Number(ext?.getAttribute("cx") || 0), Number(chExt?.getAttribute("cx") || 0));
        const ratioY = ratio(Number(ext?.getAttribute("cy") || 0), Number(chExt?.getAttribute("cy") || 0));
        const offsetX =
          transform.offsetX +
          (Number(off?.getAttribute("x") || 0) - Number(chOff?.getAttribute("x") || 0) * ratioX) *
            transform.scaleX;
        const offsetY =
          transform.offsetY +
          (Number(off?.getAttribute("y") || 0) - Number(chOff?.getAttribute("y") || 0) * ratioY) *
            transform.scaleY;
        await collect(node, {
          offsetX,
          offsetY,
          scaleX: transform.scaleX * ratioX,
          scaleY: transform.scaleY * ratioY,
        });
      }
    }
  };

  const tree = nodes(document, "spTree")[0];
  if (tree) {
    await collect(tree, { offsetX: 0, offsetY: 0, scaleX, scaleY });
  }

  const background = await readSlideBackground(context, document, relationships);
  const notes = await readNotes(context, path, relationships, index);

  return {
    id: makeId("slide"),
    layout: "blank",
    elements,
    background,
    notes,
  };
}

function ratio(value: number, base: number) {
  if (!base || !Number.isFinite(value) || !Number.isFinite(base)) return 1;
  return value / base;
}

function positionFromTransform(
  transform: Transform,
  slideSize: SlideSize,
  xfrm: Element | undefined,
): { x: number; y: number; w: number; h: number } | null {
  const off = child(xfrm, "off");
  const ext = child(xfrm, "ext");
  const rawX = Number(off?.getAttribute("x") || 0);
  const rawY = Number(off?.getAttribute("y") || 0);
  const rawW = Number(ext?.getAttribute("cx") || 0);
  const rawH = Number(ext?.getAttribute("cy") || 0);
  if (!rawW || !rawH) return null;
  const x = ((transform.offsetX + rawX * transform.scaleX) / (slideSize.width * EMU_PER_POINT)) * 100;
  const y = ((transform.offsetY + rawY * transform.scaleY) / (slideSize.height * EMU_PER_POINT)) * 100;
  const w = ((rawW * transform.scaleX) / (slideSize.width * EMU_PER_POINT)) * 100;
  const h = ((rawH * transform.scaleY) / (slideSize.height * EMU_PER_POINT)) * 100;
  return {
    x: clamp(x, -20, 120),
    y: clamp(y, -20, 120),
    w: clamp(w, 0.05, 120),
    h: clamp(h, 0.05, 120),
  };
}

function placeholderGeometry(type: string | null) {
  switch (type) {
    case "title":
    case "ctrTitle":
      return { x: 8, y: 7, w: 84, h: 18 };
    case "subTitle":
      return { x: 8, y: 27, w: 84, h: 12 };
    case "body":
    case "obj":
      return { x: 8, y: 38, w: 84, h: 48 };
    default:
      return { x: 10, y: 30, w: 62, h: 20 };
  }
}

async function readShape(
  context: ImportContext,
  shape: Element,
  transform: Transform,
  relationships: Map<string, string>,
): Promise<SlideElement | null> {
  const properties = child(shape, "spPr");
  const geometry = positionFromTransform(transform, context.size, child(properties, "xfrm"));
  const placeholder = nodes(shape, "ph")[0];
  const placeholderType = placeholder?.getAttribute("type") || (placeholder ? "body" : null);
  const box = geometry || placeholderGeometry(placeholderType);
  const textBody = child(shape, "txBody");

  if (!textBody) {
    return readShapeDecoration(context, shape, box);
  }

  const parsed = readTextBody(context, textBody, placeholderType);
  if (!parsed.lines.some(line => line.trim())) {
    return readShapeDecoration(context, shape, box);
  }

  const role = roleForPlaceholder(placeholderType);
  const isPlaceholderBody = placeholderType === "body" || placeholderType === "obj";
  const bullet = parsed.bullet || (isPlaceholderBody && parsed.lines.filter(line => line.trim()).length > 1);

  return {
    id: makeId("el"),
    kind: "text",
    ...box,
    role,
    text: parsed.lines.join("\n"),
    fontSize: parsed.fontSize ?? defaultFontSizeForPlaceholder(placeholderType),
    bold: parsed.bold,
    italic: parsed.italic,
    underline: parsed.underline,
    color: parsed.color,
    fontFamily: parsed.fontFamily || (role === "title" ? context.theme.majorFont : context.theme.minorFont),
    align: parsed.align,
    valign: parsed.valign,
    bullet,
    lineHeight: parsed.lineHeight,
  };
}

function roleForPlaceholder(type: string | null): SlideElement["role"] {
  if (type === "title" || type === "ctrTitle") return "title";
  if (type === "subTitle") return "subtitle";
  if (type === "body" || type === "obj") return "body";
  return "custom";
}

function defaultFontSizeForPlaceholder(type: string | null) {
  if (type === "title" || type === "ctrTitle") return 40;
  if (type === "subTitle") return 20;
  if (type === "body" || type === "obj") return 18;
  return 16;
}

function readShapeDecoration(
  context: ImportContext,
  shape: Element,
  box: { x: number; y: number; w: number; h: number },
): SlideElement | null {
  const properties = child(shape, "spPr");
  const preset = child(child(properties, "prstGeom"), "prst")?.getAttribute("prst") || "rect";
  const solid = child(child(properties, "solidFill"), "srgbClr") || child(child(properties, "solidFill"), "schemeClr");
  const line = child(child(properties, "ln"), "solidFill");
  const lineColor = child(line, "srgbClr") || child(line, "schemeClr");
  const fill = resolveColor(context.theme, solid);
  const stroke = resolveColor(context.theme, lineColor);
  if (!fill && !stroke) return null;

  const shapeKind =
    preset === "ellipse" ? "ellipse" : preset === "roundRect" ? "roundRect" : preset === "line" ? "line" : "rect";

  return {
    id: makeId("el"),
    kind: "shape",
    ...box,
    shape: shapeKind,
    fill: fill || undefined,
    stroke: stroke || undefined,
    strokeWidth: line ? Number(child(properties, "ln")?.getAttribute("w") || 12700) / EMU_PER_POINT : undefined,
  };
}

interface ParsedText {
  lines: string[];
  bullet: boolean;
  align?: SlideTextAlign;
  valign?: SlideVerticalAlign;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  color?: string;
  fontFamily?: string;
  lineHeight?: number;
}

function readTextBody(context: ImportContext, body: Element, placeholderType: string | null): ParsedText {
  const lines: string[] = [];
  let bulletParagraphs = 0;
  let plainParagraphs = 0;
  const bodyProperties = child(body, "bodyPr");
  const anchor = bodyProperties?.getAttribute("anchor");
  let align: SlideTextAlign | undefined;
  let fontSize: number | undefined;
  let bold: boolean | undefined;
  let italic: boolean | undefined;
  let underline: boolean | undefined;
  let color: string | undefined;
  let fontFamily: string | undefined;

  for (const paragraph of children(body, "p")) {
    const paragraphProperties = child(paragraph, "pPr");
    const level = Number(paragraphProperties?.getAttribute("lvl") || 0);
    const hasBulletMark = Boolean(
      child(paragraphProperties, "buChar") || child(paragraphProperties, "buAutoNum"),
    );
    const hasNoBulletMark = Boolean(child(paragraphProperties, "buNone"));
    const paragraphAlign = paragraphProperties?.getAttribute("algn");
    if (paragraphAlign && !align) {
      align = paragraphAlign === "ctr" ? "center" : paragraphAlign === "r" ? "right" : "left";
    }

    let line = "";
    for (const node of Array.from(paragraph.children)) {
      if (node.localName === "r" || node.localName === "fld") {
        const properties = child(node, "rPr");
        const text = child(node, "t")?.textContent || "";
        line += text;
        if (!fontSize && properties?.getAttribute("sz")) {
          fontSize = Number(properties.getAttribute("sz")) / 100;
        }
        if (bold === undefined && properties?.hasAttribute("b")) bold = properties.getAttribute("b") === "1";
        if (italic === undefined && properties?.hasAttribute("i")) italic = properties.getAttribute("i") === "1";
        if (underline === undefined && properties?.hasAttribute("u")) {
          const value = properties.getAttribute("u");
          underline = Boolean(value && value !== "none");
        }
        if (!color) {
          const solid = child(properties, "solidFill");
          color = resolveColor(context.theme, child(solid, "srgbClr") || child(solid, "schemeClr"));
        }
        if (!fontFamily) fontFamily = firstTypeface(child(properties, "latin"));
      } else if (node.localName === "br") {
        line += "\n";
      } else if (node.localName === "endParaRPr") {
        const properties = node;
        if (!fontSize && properties.getAttribute("sz")) {
          fontSize = Number(properties.getAttribute("sz")) / 100;
        }
      }
    }

    const indent = level > 0 ? "  ".repeat(level) : "";
    for (const part of line.split("\n")) {
      const empty = part.trim().length === 0;
      lines.push(empty ? "" : `${indent}${part}`);
      if (empty) continue;
      if (hasBulletMark) bulletParagraphs += 1;
      else if (hasNoBulletMark) plainParagraphs += 1;
    }
  }

  // PowerPoint emits `buNone` on blank spacer paragraphs too. Judge bullets by
  // the paragraphs that actually contain text, otherwise one blank line would
  // strip bullet formatting from the whole text box.
  const bodyBullet = bulletParagraphs > 0 && bulletParagraphs >= plainParagraphs;
  return {
    lines,
    bullet: bodyBullet,
    align,
    valign: anchor === "ctr" ? "middle" : anchor === "b" ? "bottom" : anchor === "t" ? "top" : undefined,
    fontSize,
    bold,
    italic,
    underline,
    color,
    fontFamily,
    lineHeight: undefined,
  };
}

function resolveColor(theme: ThemeInfo, element: Element | undefined): string | undefined {
  if (!element) return undefined;
  if (element.localName === "srgbClr") {
    const value = element.getAttribute("val");
    return value ? `#${value.toUpperCase()}` : undefined;
  }
  if (element.localName === "schemeClr") {
    const value = element.getAttribute("val");
    return value ? theme.colors.get(value) : undefined;
  }
  const parent = element.parentElement;
  if (!parent) return undefined;
  const srgb = child(parent, "srgbClr");
  const scheme = child(parent, "schemeClr");
  return srgb?.getAttribute("val")
    ? `#${srgb.getAttribute("val")!.toUpperCase()}`
    : scheme?.getAttribute("val")
      ? theme.colors.get(scheme.getAttribute("val")!)
      : undefined;
}

async function readPicture(
  context: ImportContext,
  picture: Element,
  transform: Transform,
  relationships: Map<string, string>,
): Promise<SlideElement | null> {
  const properties = child(picture, "spPr");
  const geometry = positionFromTransform(transform, context.size, child(properties, "xfrm"));
  if (!geometry) return null;
  const blip = nodes(picture, "blip")[0];
  const embed = attrLocal(blip, "embed");
  const target = embed ? relationships.get(embed) : undefined;
  if (!target) return null;
  const src = await readImageData(context, target);
  if (!src) return null;
  return {
    id: makeId("el"),
    kind: "image",
    ...geometry,
    src,
    alt: nodes(picture, "cNvPr")[0]?.getAttribute("descr") || "演示图片",
    fit: "cover",
  };
}

async function readImageData(context: ImportContext, path: string): Promise<string | null> {
  const cached = context.images.get(path);
  if (cached !== undefined) return cached;
  const entry = context.zip.file(path);
  if (!entry) {
    context.images.set(path, null);
    return null;
  }
  const extension = path.split(".").pop()?.toLowerCase() || "";
  const mime = imageMime(extension);
  if (!mime) {
    context.messages.add("部分 EMF/WMF 矢量图无法在浏览器中显示，已跳过。");
    context.images.set(path, null);
    return null;
  }
  const bytes = await entry.async("uint8array");
  if (bytes.byteLength > MAX_IMAGE_BYTES || context.embeddedImageBytes + bytes.byteLength > MAX_EMBEDDED_IMAGE_BYTES) {
    context.messages.add("部分图片体积过大，已跳过以保持编辑流畅。");
    context.images.set(path, null);
    return null;
  }
  context.embeddedImageBytes += bytes.byteLength;
  const base64 = bytesToBase64(bytes);
  const src = `data:${mime};base64,${base64}`;
  context.images.set(path, src);
  return src;
}

function imageMime(extension: string): string | null {
  switch (extension) {
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "gif":
      return "image/gif";
    case "svg":
      return "image/svg+xml";
    case "webp":
      return "image/webp";
    case "bmp":
      return "image/bmp";
    default:
      return null;
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

function readTable(
  context: ImportContext,
  frame: Element,
  transform: Transform,
): SlideElement | null {
  const table = nodes(frame, "tbl")[0];
  if (!table) return null;
  const geometry = positionFromTransform(transform, context.size, child(frame, "xfrm"));
  const lines: string[] = [];
  for (const row of children(table, "tr")) {
    const cells = children(row, "tc").map(cell => {
      const text = nodes(cell, "t")
        .map(node => node.textContent || "")
        .join("")
        .trim();
      return text;
    });
    if (cells.some(Boolean)) lines.push(cells.join("  |  "));
  }
  if (lines.length === 0) return null;
  return {
    id: makeId("el"),
    kind: "text",
    ...(geometry || placeholderGeometry(null)),
    role: "custom",
    text: lines.join("\n"),
    fontSize: 15,
    bullet: false,
    valign: "top",
  };
}

async function readSlideBackground(
  context: ImportContext,
  document: Document,
  relationships: Map<string, string>,
): Promise<SlideBackground> {
  const background = nodes(document, "bg")[0];
  if (!background) return { type: "color", color: "#FFFFFF" };
  const properties = child(background, "bgPr");
  if (!properties) return { type: "color", color: "#FFFFFF" };

  const solid = child(properties, "solidFill");
  const solidColor = resolveColor(context.theme, child(solid, "srgbClr") || child(solid, "schemeClr"));
  if (solidColor) return { type: "color", color: solidColor };

  const gradient = child(properties, "gradFill");
  if (gradient) {
    const stops = nodes(gradient, "gs").map(stop => resolveColor(context.theme, child(stop, "srgbClr") || child(stop, "schemeClr")));
    const colors = stops.filter((color): color is string => Boolean(color));
    if (colors.length >= 2) {
      return { type: "gradient", from: colors[0], to: colors[colors.length - 1] };
    }
    if (colors.length === 1) return { type: "color", color: colors[0] };
  }

  const blipFill = child(properties, "blipFill");
  const embed = attrLocal(nodes(blipFill || properties, "blip")[0], "embed");
  const target = embed ? relationships.get(embed) : undefined;
  if (target) {
    const src = await readImageData(context, target);
    if (src) return { type: "image", src };
  }

  return { type: "color", color: "#FFFFFF" };
}

async function readNotes(
  context: ImportContext,
  slidePath: string,
  relationships: Map<string, string>,
  index: number,
): Promise<string | undefined> {
  const notesPath = [...relationships.values()].find(path => path.includes("/notesSlides/"));
  if (!notesPath) return undefined;
  const entry = context.zip.file(notesPath);
  if (!entry) return undefined;
  try {
    const document = await readXml(entry);
    const lines = nodes(document, "p")
      .map(paragraph => nodes(paragraph, "t").map(node => node.textContent || "").join("").trim())
      .filter(Boolean);
    const text = lines.filter(line => !/^\d+$/.test(line)).join("\n").trim();
    return text || undefined;
  } catch {
    context.messages.add(`第 ${index + 1} 页的备注未能读取。`);
    return undefined;
  }
}

function clamp(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function backgroundBaseColor(background: SlideBackground): string | undefined {
  if (background.type === "color") return background.color;
  if (background.type === "gradient") return background.from;
  return undefined;
}

function themeForSlides(slides: Slide[]): string {
  const base = slides.length ? backgroundBaseColor(slides[0].background) : undefined;
  return base && isDarkColor(base) ? "forest" : "ink";
}

function isDarkColor(value: string): boolean {
  const hexValue = value.trim().replace(/^#/, "");
  if (hexValue.length !== 6 && hexValue.length !== 3) return false;
  const full =
    hexValue.length === 3
      ? hexValue
          .split("")
          .map(char => `${char}${char}`)
          .join("")
      : hexValue;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  if ([r, g, b].some(channel => Number.isNaN(channel))) return false;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.45;
}
