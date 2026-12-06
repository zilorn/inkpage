import JSZip from "jszip";
import type { PageSettings } from "./types";
import { createDefaultPageSettings, normalizePageSettings, PAGE_PRESETS, twipsToMm } from "./page";

const WORD_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

export interface DocxMeta {
  title: string;
  creator: string;
  page: PageSettings;
  messages: string[];
}

export async function extractDocxMeta(buffer: ArrayBuffer, fallbackName: string): Promise<DocxMeta> {
  const messages: string[] = [];
  const page = createDefaultPageSettings();
  let title = "";
  let creator = "";

  try {
    const zip = await JSZip.loadAsync(buffer);
    const documentFile = zip.file("word/document.xml");
    const coreFile = zip.file("docProps/core.xml");

    if (coreFile) {
      const coreXml = parseXml(await coreFile.async("string"));
      title = firstText(coreXml, "title");
      creator = firstText(coreXml, "creator");
    }

    if (!documentFile) {
      messages.push("未找到 Word 文档主体，已使用默认页面设置。");
      return { title: title || titleFromName(fallbackName), creator, page, messages };
    }

    const documentXml = parseXml(await documentFile.async("string"));
    if (elements(documentXml, "oMath").length > 0) {
      // Mammoth does not convert OMML, so equations would disappear silently.
      messages.push("Word 公式暂不随文档导入，已跳过；可在「插入 → 公式」中重新添加。");
    }
    const sections = elements(documentXml, "sectPr");
    const sectPr = sections[sections.length - 1];
    if (!sectPr) {
      return { title: title || titleFromName(fallbackName), creator, page, messages };
    }

    const pageSize = firstElement(sectPr, "pgSz");
    if (pageSize) {
      const widthTwips = numberAttr(pageSize, "w");
      const heightTwips = numberAttr(pageSize, "h");
      if (widthTwips > 0 && heightTwips > 0) {
        applyPageSize(page, twipsToMm(widthTwips), twipsToMm(heightTwips), pageSize.getAttribute("w:orient") || "");
      }
    } else {
      messages.push("未检测到纸张尺寸，已使用 A4。");
    }

    const pageMargin = firstElement(sectPr, "pgMar");
    if (pageMargin) {
      page.margins.top = positiveOr(page.margins.top, twipsToMm(numberAttr(pageMargin, "top")));
      page.margins.right = positiveOr(page.margins.right, twipsToMm(numberAttr(pageMargin, "right")));
      page.margins.bottom = positiveOr(page.margins.bottom, twipsToMm(numberAttr(pageMargin, "bottom")));
      page.margins.left = positiveOr(page.margins.left, twipsToMm(numberAttr(pageMargin, "left")));
      page.headerDistance = positiveOr(
        page.headerDistance,
        twipsToMm(numberAttr(pageMargin, "header")),
      );
      page.footerDistance = positiveOr(
        page.footerDistance,
        twipsToMm(numberAttr(pageMargin, "footer")),
      );
    }

    const rels = await readRelationships(zip);
    const headerRefs = elements(sectPr, "headerReference");
    const footerRefs = elements(sectPr, "footerReference");
    let hasPageField = false;
    let totalPagesField = false;
    let differentFirstPage = false;

    const readPart = async (reference: Element) => {
      const type = reference.getAttribute("w:type") || "default";
      const id = reference.getAttributeNS(REL_NS, "id") || reference.getAttribute("r:id") || "";
      const target = rels.get(id);
      if (!target) return null;
      const path = normalizePartPath(target);
      const file = zip.file(path);
      if (!file) return null;
      const parsed = extractHeaderFooter(await file.async("string"));
      hasPageField ||= parsed.hasPageField;
      totalPagesField ||= parsed.hasTotalPagesField;
      if (type === "first") differentFirstPage = true;
      return { type, parsed };
    };

    for (const reference of headerRefs) {
      const result = await readPart(reference);
      if (!result) continue;
      if (result.parsed.hasPageField) hasPageField = true;
      if (result.parsed.hasTotalPagesField) totalPagesField = true;
      if (result.type === "first") {
        page.firstPageHeader = result.parsed.text;
      } else if (result.type === "default") {
        page.headerText = result.parsed.text;
      }
    }

    for (const reference of footerRefs) {
      const result = await readPart(reference);
      if (!result) continue;
      if (result.parsed.hasPageField) hasPageField = true;
      if (result.parsed.hasTotalPagesField) totalPagesField = true;
      if (result.type === "first") {
        page.firstPageFooter = result.parsed.text;
      } else if (result.type === "default") {
        page.footerText = result.parsed.text;
      }
    }

    page.differentFirstPage = differentFirstPage;
    page.pageNumbers = hasPageField;
    page.pageNumberFormat = totalPagesField ? "pageOfTotal" : "page";
    if (!hasPageField) {
      // Page numbers are only enabled when the source document actually has a
      // PAGE field, otherwise imported letters would gain unwanted numbering.
      page.pageNumberFormat = "page";
    }

    return { title: title || titleFromName(fallbackName), creator, page: normalizePageSettings(page), messages };
  } catch (error) {
    messages.push("页面设置读取失败，已使用默认版式。");
    return { title: title || titleFromName(fallbackName), creator, page, messages };
  }
}

function applyPageSize(page: PageSettings, width: number, height: number, orient: string) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return;
  const landscape = width > height || orient === "landscape";
  page.width = width;
  page.height = height;
  page.orientation = landscape ? "landscape" : "portrait";

  const candidates = Object.entries(PAGE_PRESETS) as Array<
    [keyof typeof PAGE_PRESETS, (typeof PAGE_PRESETS)[keyof typeof PAGE_PRESETS]]
  >;
  const match = candidates.find(([, preset]) => {
    const base = [preset.width, preset.height].sort((a, b) => a - b);
    const actual = [width, height].sort((a, b) => a - b);
    return Math.abs(base[0] - actual[0]) <= 2 && Math.abs(base[1] - actual[1]) <= 2;
  });

  if (match) {
    page.size = match[0];
    page.width = landscape ? match[1].height : match[1].width;
    page.height = landscape ? match[1].width : match[1].height;
  } else {
    page.size = "Custom";
  }
}

async function readRelationships(zip: JSZip) {
  const map = new Map<string, string>();
  const file = zip.file("word/_rels/document.xml.rels");
  if (!file) return map;
  const xml = parseXml(await file.async("string"));
  for (const relationship of elements(xml, "Relationship")) {
    const id = relationship.getAttribute("Id");
    const target = relationship.getAttribute("Target");
    if (id && target) map.set(id, target);
  }
  return map;
}

function extractHeaderFooter(xmlText: string) {
  const xml = parseXml(xmlText);
  const rawText = elements(xml, "t")
    .map(node => node.textContent || "")
    .join("")
    .replace(/\s+/g, " ")
    .trim();
  const instructions = elements(xml, "instrText")
    .map(node => node.textContent || "")
    .join(" ");
  const hasPageField = /\bPAGE\b/i.test(instructions);
  const hasTotalPagesField = /\b(NUMPAGES|SECTIONPAGES)\b/i.test(instructions);

  // Strip the visual page-number wrapper ("第 页", "Page of") from imported
  // header/footer text. Page numbers are represented by the pageNumbers flag
  // and regenerated as a fresh PAGE field on the next export.
  let text = rawText;
  if (hasPageField) {
    text = text
      .replace(/第\s*页(?:\s*\/\s*共\s*页)?/g, "")
      .replace(/\bPage\b\s*(?:\d+\s*(?:of\s*\d+)?)?/gi, "")
      .replace(/^[\s·•|/–—-]+|[\s·•|/–—-]+$/g, "")
      .trim();
  }

  return {
    text: text.slice(0, 500),
    hasPageField,
    hasTotalPagesField,
  };
}

function normalizePartPath(target: string) {
  const clean = target.replace(/\\/g, "/").replace(/^\/+/, "");
  return clean.startsWith("word/") ? clean : `word/${clean}`;
}

function parseXml(text: string) {
  return new DOMParser().parseFromString(text, "application/xml");
}

function elements(root: Document | Element, localName: string) {
  const byAnyNamespace = Array.from(root.getElementsByTagNameNS("*", localName));
  if (byAnyNamespace.length > 0) return byAnyNamespace;
  return Array.from(root.getElementsByTagName(`w:${localName}`));
}

function firstElement(root: Document | Element, localName: string) {
  return elements(root, localName)[0] ?? null;
}

function firstText(root: Document, localName: string) {
  const nodes = Array.from(root.getElementsByTagNameNS("*", localName));
  return nodes[0]?.textContent?.trim() || "";
}

function numberAttr(element: Element, localName: string) {
  const value =
    element.getAttribute(`w:${localName}`) ||
    element.getAttributeNS(WORD_NS, localName) ||
    element.getAttribute(localName);
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function positiveOr(fallback: number, value: number) {
  return value > 0 ? value : fallback;
}

function titleFromName(name: string) {
  return name.replace(/\.(docx?|docm)$/i, "").replace(/[_-]+/g, " ").trim() || "导入的文档";
}
