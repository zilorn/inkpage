import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  LineRuleType,
  Math as DocxMath,
  Packer,
  PageBreak,
  PageNumber,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableOfContents,
  TableRow,
  TextRun,
  UnderlineType,
  VerticalAlign,
  WidthType,
  type FileChild,
  type IParagraphOptions,
  type IRunOptions,
  type ITableBordersOptions,
  type ITableCellOptions,
  type ILevelsOptions,
  type NumberingDefinition,
} from "docx";
import type { PageSettings } from "./types";
import { cssLengthToPt, mmToPx, mmToTwips, ptToHalfPoints } from "./page";
import { escapeHtml, sanitizeFileName } from "./utils";
import { buildMathElement } from "./equation";

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

interface InlineStyle {
  bold?: boolean;
  italics?: boolean;
  underline?: boolean;
  strike?: boolean;
  code?: boolean;
  color?: string;
  sizeHalfPoints?: number;
  font?: string;
  shading?: string;
  subScript?: boolean;
  superScript?: boolean;
}

interface InlinePiece {
  kind: "text";
  text: string;
  style: InlineStyle;
  link?: string;
  break?: number;
}

interface MathPiece {
  kind: "math";
  latex: string;
}

type Piece = InlinePiece | MathPiece;

interface ImageAsset {
  data: Uint8Array;
  type: "png" | "jpg" | "gif" | "bmp";
  width: number;
  height: number;
  alt: string;
}

interface ConvertContext {
  page: PageSettings;
  registry: NumberingRegistry;
  images: Map<HTMLImageElement, ImageAsset | null>;
  quote?: boolean;
  compact?: boolean;
  list?: { reference: string; level: number; numbered: boolean };
  inCell?: boolean;
}

interface ExportOptions {
  html: string;
  page: PageSettings;
  title: string;
  author?: string;
}

const BLOCK_TAGS = new Set([
  "ADDRESS",
  "ARTICLE",
  "ASIDE",
  "BLOCKQUOTE",
  "DIV",
  "DL",
  "FIGCAPTION",
  "FIGURE",
  "FOOTER",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "HEADER",
  "HR",
  "LI",
  "MAIN",
  "NAV",
  "OL",
  "P",
  "PRE",
  "SECTION",
  "TABLE",
  "UL",
]);

class NumberingRegistry {
  readonly configs: NumberingDefinition[] = [];
  private sequence = 0;

  add(kind: "bullet" | "decimal", start = 1) {
    const reference = `ink-${kind}-${++this.sequence}`;
    const levels = Array.from({ length: 5 }, (_, level): ILevelsOptions => {
      if (kind === "bullet") {
        const symbols = ["•", "◦", "▪", "•", "◦"];
        return {
          level,
          format: LevelFormat.BULLET,
          text: symbols[level],
          alignment: AlignmentType.LEFT,
          style: {
            run: { font: "Arial", size: 22 },
            paragraph: {
              indent: { left: 720 * (level + 1), hanging: 360 },
            },
          },
        };
      }
      const text =
        level === 0
          ? "%1."
          : `${Array.from({ length: level + 1 }, (_, index) => `%${index + 1}`).join(".")}.`;
      return {
        level,
        format: LevelFormat.DECIMAL,
        text,
        start: level === 0 ? start : 1,
        alignment: AlignmentType.LEFT,
        style: {
          paragraph: {
            indent: { left: 720 * (level + 1), hanging: 360 },
          },
        },
      };
    });
    this.configs.push({ reference, levels });
    return reference;
  }
}

export async function buildDocxBlob(options: ExportOptions): Promise<Blob> {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(`<body>${options.html}</body>`, "text/html");
  const body = parsed.body;
  const images = await prepareImages(body, options.page);
  const registry = new NumberingRegistry();
  const context: ConvertContext = { page: options.page, registry, images };
  const children = await convertBlocks(Array.from(body.childNodes), context);
  const section = buildSection(options.page, children);

  const doc = new Document({
    creator: options.author || "Inkpage",
    lastModifiedBy: options.author || "Inkpage",
    title: options.title,
    description: "Created with Inkpage — a local-first Word document editor.",
    subject: options.title,
    features: { updateFields: true },
    styles: buildStyles(options.page),
    numbering: { config: registry.configs },
    sections: [section],
  });

  return Packer.toBlob(doc);
}

export async function exportDocxFile(options: ExportOptions): Promise<{ blob: Blob; fileName: string }> {
  const blob = await buildDocxBlob(options);
  return { blob, fileName: `${sanitizeFileName(options.title)}.docx` };
}

function buildSection(page: PageSettings, children: FileChild[]) {
  const landscape = page.orientation === "landscape";
  const headers: { default?: Header; first?: Header } = {};
  const footers: { default?: Footer; first?: Footer } = {};

  if (page.headerText.trim()) {
    headers.default = headerFor(page.headerText, page);
  }
  if (page.differentFirstPage) {
    headers.first = page.firstPageHeader.trim() ? headerFor(page.firstPageHeader, page) : emptyHeader();
  }

  const defaultFooter = footerFor(page.footerText, page, page.pageNumbers);
  if (defaultFooter) footers.default = defaultFooter;
  if (page.differentFirstPage) {
    const firstFooter = footerFor(page.firstPageFooter || page.footerText, page, page.pageNumbers);
    footers.first = firstFooter || emptyFooter();
  }

  return {
    properties: {
      titlePage: page.differentFirstPage,
      page: {
        size: {
          width: mmToTwips(page.width),
          height: mmToTwips(page.height),
          orientation: landscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
        },
        margin: {
          top: mmToTwips(page.margins.top),
          right: mmToTwips(page.margins.right),
          bottom: mmToTwips(page.margins.bottom),
          left: mmToTwips(page.margins.left),
          header: mmToTwips(page.headerDistance),
          footer: mmToTwips(page.footerDistance),
          gutter: 0,
        },
      },
    },
    headers: Object.keys(headers).length > 0 ? headers : undefined,
    footers: Object.keys(footers).length > 0 ? footers : undefined,
    children,
  };
}

function headerFor(text: string, page: PageSettings) {
  return new Header({
    children: [
      new Paragraph({
        spacing: { after: 0 },
        border: {
          bottom: {
            color: "D9DED7",
            space: 6,
            size: 4,
            style: BorderStyle.SINGLE,
          },
        },
        children: [
          new TextRun({
            text,
            size: 17,
            color: "8B8D82",
            font: fontOption(page.defaultFont),
            allCaps: false,
          }),
        ],
      }),
    ],
  });
}

function footerFor(text: string, page: PageSettings, pageNumbers: boolean) {
  const trimmed = text.trim();
  if (!trimmed && !pageNumbers) return null;
  const pieces: (TextRun)[] = [];
  if (trimmed) {
    pieces.push(
      new TextRun({
        text: trimmed,
        size: 16,
        color: "8B8D82",
        font: fontOption(page.defaultFont),
      }),
    );
  }
  if (pageNumbers) {
    if (trimmed) pieces.push(new TextRun({ text: "   ·   ", size: 16, color: "B3B7AE" }));
    if (page.pageNumberFormat === "pageOfTotal") {
      pieces.push(new TextRun({ text: "第 ", size: 16, color: "8B8D82" }));
      pieces.push(new TextRun({ children: [PageNumber.CURRENT], size: 16, color: "8B8D82" }));
      pieces.push(new TextRun({ text: " 页 / 共 ", size: 16, color: "8B8D82" }));
      pieces.push(new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: "8B8D82" }));
      pieces.push(new TextRun({ text: " 页", size: 16, color: "8B8D82" }));
    } else {
      pieces.push(new TextRun({ text: "第 ", size: 16, color: "8B8D82" }));
      pieces.push(new TextRun({ children: [PageNumber.CURRENT], size: 16, color: "8B8D82" }));
      pieces.push(new TextRun({ text: " 页", size: 16, color: "8B8D82" }));
    }
  }
  return new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 0 },
        children: pieces,
      }),
    ],
  });
}

function emptyHeader() {
  return new Header({ children: [new Paragraph({ children: [] })] });
}

function emptyFooter() {
  return new Footer({ children: [new Paragraph({ children: [] })] });
}

function buildStyles(page: PageSettings) {
  const defaultFont = fontOption(page.defaultFont);
  const lineTwips = Math.round(240 * page.lineSpacing);
  return {
    default: {
      document: {
        run: {
          font: defaultFont,
          size: ptToHalfPoints(page.defaultFontSize),
          color: "20261F",
        },
        paragraph: {
          spacing: { line: lineTwips, lineRule: LineRuleType.AUTO, after: 140 },
        },
      },
      heading1: {
        run: {
          font: { ascii: "Aptos Display", hAnsi: "Aptos Display", eastAsia: page.defaultFont },
          size: 60,
          bold: true,
          color: "16241D",
        },
        paragraph: {
          spacing: { before: 0, after: 260, line: 288, lineRule: LineRuleType.AUTO },
          keepNext: true,
        },
      },
      heading2: {
        run: {
          font: { ascii: "Aptos Display", hAnsi: "Aptos Display", eastAsia: page.defaultFont },
          size: 32,
          bold: true,
          color: "23664F",
        },
        paragraph: {
          spacing: { before: 420, after: 160, line: 300, lineRule: LineRuleType.AUTO },
          keepNext: true,
        },
      },
      heading3: {
        run: { font: defaultFont, size: 26, bold: true, color: "1F2B24" },
        paragraph: { spacing: { before: 320, after: 120 }, keepNext: true },
      },
      heading4: {
        run: { font: defaultFont, size: 23, bold: true, color: "2B3830" },
        paragraph: { spacing: { before: 260, after: 100 }, keepNext: true },
      },
      hyperlink: {
        run: { color: "23664F", underline: { type: UnderlineType.SINGLE } },
      },
      listParagraph: {
        paragraph: { spacing: { after: 80 } },
      },
    },
    paragraphStyles: [
      {
        id: "InkQuote",
        name: "Ink Quote",
        basedOn: "Normal",
        next: "Normal",
        quickFormat: false,
        run: {
          italics: true,
          color: "45534A",
          font: { ascii: "Georgia", hAnsi: "Georgia", eastAsia: page.defaultFont },
          size: 23,
        },
        paragraph: {
          indent: { left: 720, right: 720 },
          spacing: { before: 160, after: 260, line: 320, lineRule: LineRuleType.AUTO },
          border: {
            left: {
              style: BorderStyle.SINGLE,
              size: 14,
              color: "C6A66A",
              space: 12,
            },
          },
        },
      },
      {
        id: "InkCode",
        name: "Ink Code",
        basedOn: "Normal",
        next: "Normal",
        quickFormat: false,
        run: {
          font: { ascii: "Consolas", hAnsi: "Consolas", eastAsia: "Microsoft YaHei" },
          size: 19,
          color: "28332D",
        },
        paragraph: {
          indent: { left: 240, right: 240 },
          shading: { type: ShadingType.CLEAR, fill: "F2F3ED", color: "auto" },
          spacing: { before: 80, after: 80, line: 260, lineRule: LineRuleType.AUTO },
        },
      },
    ],
  };
}

function fontOption(name: string): { ascii: string; hAnsi: string; eastAsia: string } {
  return { ascii: name, hAnsi: name, eastAsia: name };
}

async function convertBlocks(nodes: ChildNode[], context: ConvertContext): Promise<FileChild[]> {
  const output: FileChild[] = [];
  let inlineBuffer: ChildNode[] = [];

  const flushInline = async () => {
    if (inlineBuffer.length === 0) return;
    const hasContent = inlineBuffer.some(
      node =>
        (node.textContent || "").trim().length > 0 ||
        (node instanceof HTMLElement && (node.hasAttribute("data-ink-equation") || node.tagName === "IMG")),
    );
    if (hasContent) {
      output.push(makeParagraphFromInline(inlineBuffer, context));
    }
    inlineBuffer = [];
  };

  for (const node of nodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      inlineBuffer.push(node);
      continue;
    }
    if (!(node instanceof HTMLElement)) {
      continue;
    }
    if (!BLOCK_TAGS.has(node.tagName) && node.tagName !== "BR" && node.tagName !== "IMG") {
      inlineBuffer.push(node);
      continue;
    }

    await flushInline();
    const converted = await convertBlock(node, context);
    output.push(...converted);
  }

  await flushInline();
  if (output.length === 0) output.push(new Paragraph({ children: [] }));
  return output;
}

async function convertBlock(element: HTMLElement, context: ConvertContext): Promise<FileChild[]> {
  const tag = element.tagName;

  if (element.getAttribute("data-ink-equation") === "block") {
    const latex = element.getAttribute("data-latex") || "";
    const math = buildMathElement(latex);
    return [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 160, after: 160 },
        children: math ? [math] : [new TextRun({ text: latex })],
      }),
    ];
  }

  if (tag === "H1" || tag === "H2" || tag === "H3" || tag === "H4" || tag === "H5" || tag === "H6") {
    return [paragraphFromElement(element, context, headingLevelFor(tag))];
  }
  if (tag === "P") {
    return [paragraphFromElement(element, context)];
  }
  if (tag === "UL" || tag === "OL") {
    const output: FileChild[] = [];
    await appendList(element, context, output, 0);
    return output;
  }
  if (tag === "BLOCKQUOTE") {
    const output: FileChild[] = [];
    for (const child of Array.from(element.childNodes)) {
      if (child instanceof HTMLElement && BLOCK_TAGS.has(child.tagName)) {
        const blocks = await convertBlock(child, { ...context, quote: true });
        output.push(...blocks);
      }
    }
    if (output.length === 0) output.push(paragraphFromElement(element, { ...context, quote: true }));
    return output;
  }
  if (tag === "TABLE") {
    return [await convertTable(element as HTMLTableElement, context)];
  }
  if (tag === "HR") {
    return [
      new Paragraph({
        spacing: { before: 200, after: 240 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 6, color: "D6DBD3", space: 10 },
        },
        children: [],
      }),
    ];
  }
  if (tag === "PRE") {
    return convertPre(element, context);
  }
  if (element.hasAttribute("data-page-break")) {
    return [new Paragraph({ children: [new PageBreak()] })];
  }
  if (element.hasAttribute("data-ink-toc")) {
    return [
      new Paragraph({
        spacing: { before: 100, after: 180 },
        children: [new TextRun({ text: "目录", bold: true, size: 34, color: "18211C" })],
      }),
      new TableOfContents("目录", {
        hyperlink: true,
        headingStyleRange: "1-3",
        beginDirty: true,
      }),
    ];
  }

  const blocks = Array.from(element.childNodes).some(
    child => child instanceof HTMLElement && BLOCK_TAGS.has(child.tagName),
  );
  if (blocks) {
    return convertBlocks(Array.from(element.childNodes), context);
  }
  if ((element.textContent || "").trim() || element.querySelector("img,br")) {
    return [paragraphFromElement(element, context)];
  }
  return [];
}

function headingLevelFor(tag: string) {
  switch (tag) {
    case "H1":
      return HeadingLevel.HEADING_1;
    case "H2":
      return HeadingLevel.HEADING_2;
    case "H3":
      return HeadingLevel.HEADING_3;
    case "H4":
      return HeadingLevel.HEADING_4;
    case "H5":
      return HeadingLevel.HEADING_5;
    default:
      return HeadingLevel.HEADING_6;
  }
}

function paragraphFromElement(
  element: HTMLElement,
  context: ConvertContext,
  heading?: (typeof HeadingLevel)[keyof typeof HeadingLevel],
) {
  const options: Mutable<IParagraphOptions> = {
    children: inlineChildren(element, context),
    alignment: alignmentFor(element),
    heading,
    style: context.quote && !heading ? "InkQuote" : undefined,
  };

  const indent = indentFor(element);
  if (context.list && !context.quote) {
    options.numbering = context.list.numbered
      ? { reference: context.list.reference, level: context.list.level }
      : undefined;
    options.indent = { left: 720 * (context.list.level + 1), hanging: context.list.numbered ? 360 : 0 };
  } else if (indent) {
    options.indent = { left: indent };
  }

  const line = lineSpacingFor(element);
  if (context.compact) {
    options.spacing = { after: 40, line: 264, lineRule: LineRuleType.AUTO };
  } else if (line) {
    options.spacing = { line, lineRule: LineRuleType.AUTO };
  }

  return new Paragraph(options);
}

function makeParagraphFromInline(nodes: ChildNode[], context: ConvertContext) {
  const holder = document.createElement("p");
  nodes.forEach(node => holder.appendChild(node.cloneNode(true)));
  return paragraphFromElement(holder, context);
}

function convertPre(element: HTMLElement, context: ConvertContext): FileChild[] {
  const text = element.textContent || "";
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  return lines.map(
    line =>
      new Paragraph({
        style: "InkCode",
        children: [new TextRun({ text: line || " " })],
        spacing: { after: 0, line: 260, lineRule: LineRuleType.AUTO },
      }),
  );
}

async function appendList(
  list: HTMLElement,
  context: ConvertContext,
  output: FileChild[],
  level: number,
  sharedReference?: string,
) {
  const ordered = list.tagName === "OL";
  const start = ordered ? Math.max(1, Number(list.getAttribute("start")) || 1) : 1;
  const reference = sharedReference || context.registry.add(ordered ? "decimal" : "bullet", start);
  const items = Array.from(list.children).filter(child => child.tagName === "LI") as HTMLElement[];

  for (const item of items) {
    let numbered = true;
    const childNodes = Array.from(item.childNodes);

    for (const child of childNodes) {
      if (child instanceof HTMLElement && (child.tagName === "UL" || child.tagName === "OL")) {
        await appendList(child, context, output, Math.min(4, level + 1), reference);
        continue;
      }
      if (child instanceof HTMLElement && BLOCK_TAGS.has(child.tagName)) {
        if (child.tagName === "P" || child.tagName.startsWith("H")) {
          output.push(
            paragraphFromElement(child, {
              ...context,
              list: { reference, level, numbered },
            }),
          );
          numbered = false;
        } else {
          const blocks = await convertBlock(child, {
            ...context,
            list: { reference, level, numbered },
          });
          output.push(...blocks);
          numbered = false;
        }
        continue;
      }
      if (child.nodeType === Node.TEXT_NODE && (child.textContent || "").trim()) {
        const holder = document.createElement("p");
        holder.textContent = child.textContent;
        output.push(paragraphFromElement(holder, { ...context, list: { reference, level, numbered } }));
        numbered = false;
      }
    }

    if (!item.querySelector("p,ul,ol,table,h1,h2,h3,h4")) {
      const holder = document.createElement("p");
      holder.innerHTML = item.innerHTML;
      output.push(paragraphFromElement(holder, { ...context, list: { reference, level, numbered } }));
    }
  }
}

async function convertTable(table: HTMLTableElement, context: ConvertContext): Promise<Table> {
  const rows: TableRow[] = [];
  for (const row of Array.from(table.rows)) {
    const cells: TableCell[] = [];
    const htmlCells = Array.from(row.cells).filter(
      cell => cell.tagName === "TD" || cell.tagName === "TH",
    );
    for (const htmlCell of htmlCells) {
      const blocks = await convertBlocks(Array.from(htmlCell.childNodes), {
        ...context,
        quote: false,
        list: undefined,
        compact: true,
        inCell: true,
      });
      const paragraphs = blocks.filter(
        (block): block is Paragraph | Table => block instanceof Paragraph || block instanceof Table,
      );
      const cellOptions: ITableCellOptions = {
        children: paragraphs.length > 0 ? paragraphs : [new Paragraph({ children: [] })],
        shading:
          htmlCell.tagName === "TH"
            ? { type: ShadingType.CLEAR, color: "auto", fill: "EEF3EC" }
            : undefined,
        verticalAlign: VerticalAlign.CENTER,
        margins: { top: 100, bottom: 100, left: 120, right: 120 },
        columnSpan: htmlCell.colSpan > 1 ? htmlCell.colSpan : undefined,
        rowSpan: htmlCell.rowSpan > 1 ? htmlCell.rowSpan : undefined,
      };
      cells.push(new TableCell(cellOptions));
    }
    if (cells.length > 0) {
      rows.push(
        new TableRow({
          children: cells,
          tableHeader: htmlCells.length > 0 && htmlCells.every(cell => cell.tagName === "TH"),
          cantSplit: true,
        }),
      );
    }
  }

  if (rows.length === 0) {
    rows.push(new TableRow({ children: [new TableCell({ children: [new Paragraph({ children: [] })] })] }));
  }

  return new Table({
    rows,
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.AUTOFIT,
    margins: { top: 100, bottom: 100, left: 120, right: 120 },
    borders: tableBorders(),
  });
}

function tableBorders(): ITableBordersOptions {
  const border = { style: BorderStyle.SINGLE, size: 4, color: "D6DBD3" };
  return {
    top: border,
    bottom: border,
    left: border,
    right: border,
    insideHorizontal: border,
    insideVertical: border,
  };
}

function alignmentFor(element: HTMLElement): (typeof AlignmentType)[keyof typeof AlignmentType] | undefined {
  const value = (element.style.textAlign || element.getAttribute("align") || "").toLowerCase();
  switch (value) {
    case "center":
      return AlignmentType.CENTER;
    case "right":
    case "end":
      return AlignmentType.RIGHT;
    case "justify":
      return AlignmentType.JUSTIFIED;
    case "left":
    case "start":
      return AlignmentType.LEFT;
    default:
      return undefined;
  }
}

function indentFor(element: HTMLElement) {
  const data = Number(element.getAttribute("data-indent"));
  if (Number.isFinite(data) && data > 0) return data * 720;
  const padding = element.style.paddingLeft;
  if (!padding) return 0;
  const px = padding.match(/^([\d.]+)px$/);
  if (px) return Math.round(Number(px[1]) * 15);
  const em = padding.match(/^([\d.]+)em$/);
  if (em) return Math.round(Number(em[1]) * 240);
  return 0;
}

function lineSpacingFor(element: HTMLElement) {
  const value = element.getAttribute("data-line-height") || element.style.lineHeight;
  if (!value) return undefined;
  if (/^[\d.]+$/.test(value)) {
    const multiple = Number(value);
    if (multiple >= 0.8 && multiple <= 4) return Math.round(240 * multiple);
    return undefined;
  }
  const px = value.match(/^([\d.]+)px$/);
  if (px) return Math.round(Number(px[1]) * 15);
  const pt = value.match(/^([\d.]+)pt$/);
  if (pt) return Math.round(Number(pt[1]) * 20);
  return undefined;
}

function inlineChildren(element: HTMLElement, context: ConvertContext) {
  const pieces: Piece[] = [];
  collectInlinePieces(element, {}, pieces);
  return piecesToChildren(pieces);
}

function collectInlinePieces(node: Node, inherited: InlineStyle, pieces: Piece[]) {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = (node.textContent || "").replace(/\u00a0/g, "\u00a0").replace(/\t/g, "    ");
    if (text) {
      pieces.push({ kind: "text", text, style: inherited });
    }
    return;
  }
  if (!(node instanceof HTMLElement)) return;

  if (node.hasAttribute("data-ink-equation")) {
    pieces.push({ kind: "math", latex: node.getAttribute("data-latex") || "" });
    return;
  }
  if (node.tagName === "BR") {
    pieces.push({ kind: "text", text: "", style: inherited, break: 1 });
    return;
  }
  if (node.tagName === "IMG") {
    const image = node as HTMLImageElement;
    const asset = loadImageAsset(image);
    if (asset) {
      pieces.push({
        kind: "text",
        text: "",
        style: inherited,
        break: 0,
      });
      // Image runs are injected through a marker on the piece object; see
      // piecesToChildren. Using a separate kind keeps TypeScript happy.
      (pieces[pieces.length - 1] as InlinePiece & { image?: ImageAsset }).image = asset;
    }
    return;
  }

  const next: InlineStyle = { ...inherited };
  const tag = node.tagName;
  if (tag === "STRONG" || tag === "B") next.bold = true;
  if (tag === "EM" || tag === "I") next.italics = true;
  if (tag === "U") next.underline = true;
  if (tag === "S" || tag === "STRIKE" || tag === "DEL") next.strike = true;
  if (tag === "CODE" || tag === "KBD" || tag === "SAMP") next.code = true;
  if (tag === "SUB") next.subScript = true;
  if (tag === "SUP") next.superScript = true;
  if (tag === "MARK") {
    next.shading = cssColorToHex(node.style.backgroundColor) || "FFF1A8";
  }
  if (tag === "A") {
    const href = (node as HTMLAnchorElement).getAttribute("href") || "";
    if (isSafeLink(href)) {
      (next as InlineStyle & { link?: string }).link = href;
    }
  }

  applyInlineStyle(node, next);
  const link = (next as InlineStyle & { link?: string }).link;
  for (const child of Array.from(node.childNodes)) {
    const before = pieces.length;
    collectInlinePieces(child, next, pieces);
    if (link) {
      for (let index = before; index < pieces.length; index += 1) {
        const piece = pieces[index];
        if (piece.kind === "text" && !piece.link) piece.link = link;
      }
    }
  }
}

function applyInlineStyle(element: HTMLElement, style: InlineStyle) {
  const css = element.style;
  if (!css) return;
  if (css.fontWeight === "bold" || Number(css.fontWeight) >= 600) style.bold = true;
  if (css.fontStyle === "italic" || css.fontStyle === "oblique") style.italics = true;
  if (css.textDecorationLine?.includes("underline") || css.textDecoration?.includes("underline")) {
    style.underline = true;
  }
  if (css.textDecorationLine?.includes("line-through") || css.textDecoration?.includes("line-through")) {
    style.strike = true;
  }
  const color = cssColorToHex(css.color);
  if (color) style.color = color;
  const background = cssColorToHex(css.backgroundColor);
  if (background) style.shading = background;
  const size = css.fontSize ? cssLengthToPt(css.fontSize, 11) : null;
  if (size && size > 0) style.sizeHalfPoints = ptToHalfPoints(size);
  const font = css.fontFamily?.split(",")[0]?.replace(/["']/g, "").trim();
  if (font) style.font = font;
}

function piecesToChildren(pieces: Piece[]) {
  const children: Array<TextRun | ExternalHyperlink | ImageRun | DocxMath> = [];
  let link = "";
  let buffer: TextRun[] = [];

  const flush = () => {
    if (buffer.length === 0) return;
    if (link) {
      children.push(new ExternalHyperlink({ link, children: buffer }));
    } else {
      children.push(...buffer);
    }
    buffer = [];
  };

  const setLink = (next: string) => {
    if (next === link) return;
    flush();
    link = next;
  };

  for (const piece of pieces) {
    if (piece.kind === "math") {
      setLink("");
      const math = buildMathElement(piece.latex);
      if (math) children.push(math);
      else if (piece.latex.trim()) buffer.push(new TextRun({ text: piece.latex }));
      continue;
    }
    const maybeImage = (piece as InlinePiece & { image?: ImageAsset }).image;
    if (maybeImage) {
      setLink("");
      children.push(
        new ImageRun({
          type: maybeImage.type,
          data: maybeImage.data,
          transformation: { width: maybeImage.width, height: maybeImage.height },
          altText: {
            name: maybeImage.alt || "图片",
            description: maybeImage.alt || "文档中的图片",
            title: maybeImage.alt || "图片",
          },
        }),
      );
      continue;
    }

    setLink(piece.link || "");
    const options = runOptions(piece.style);
    if (piece.break) {
      buffer.push(new TextRun({ ...options, break: piece.break }));
    } else if (piece.text) {
      buffer.push(new TextRun({ ...options, text: piece.text }));
    }
  }
  flush();
  if (children.length === 0) {
    children.push(new TextRun({ text: "" }));
  }
  return children;
}

function runOptions(style: InlineStyle): IRunOptions {
  const options: Mutable<IRunOptions> = {};
  if (style.bold) options.bold = true;
  if (style.italics) options.italics = true;
  if (style.underline) options.underline = { type: UnderlineType.SINGLE };
  if (style.strike) options.strike = true;
  if (style.subScript) options.subScript = true;
  if (style.superScript) options.superScript = true;
  if (style.color) options.color = style.color;
  if (style.sizeHalfPoints) options.size = style.sizeHalfPoints;
  if (style.font) options.font = fontOption(style.font);
  if (style.code) {
    options.font = fontOption("Consolas");
    options.shading = { type: ShadingType.CLEAR, fill: "F1F2EC", color: "auto" };
  }
  if (style.shading) {
    options.shading = { type: ShadingType.CLEAR, fill: style.shading, color: "auto" };
  }
  return options;
}

async function prepareImages(root: HTMLElement, page: PageSettings) {
  const map = new Map<HTMLImageElement, ImageAsset | null>();
  const contentWidth = Math.min(650, mmToPx(page.width - page.margins.left - page.margins.right));
  const images = Array.from(root.querySelectorAll("img")) as HTMLImageElement[];
  await Promise.all(
    images.map(async image => {
      map.set(image, await resolveImageAsset(image, contentWidth));
    }),
  );
  return map;
}

function loadImageAsset(image: HTMLImageElement) {
  // The asset map is injected by resolveImageAsset using a WeakMap-like
  // property on the element. DOM elements are mutable, which keeps the
  // synchronous run conversion simple.
  return (image as HTMLImageElement & { __inkAsset?: ImageAsset | null }).__inkAsset ?? null;
}

async function resolveImageAsset(image: HTMLImageElement, contentWidth: number): Promise<ImageAsset | null> {
  const src = image.getAttribute("src") || "";
  if (!src) return null;

  let blob: Blob | null = null;
  try {
    if (src.startsWith("data:")) {
      blob = await (await fetch(src)).blob();
    } else if (/^https?:/i.test(src)) {
      const response = await fetch(src, { mode: "cors" });
      if (response.ok) blob = await response.blob();
    }
  } catch {
    return null;
  }
  if (!blob) return null;

  const natural = await imageDimensions(src);
  const attrWidth = Number(image.getAttribute("width")) || Number.parseFloat(image.style.width) || 0;
  const attrHeight = Number(image.getAttribute("height")) || Number.parseFloat(image.style.height) || 0;
  const ratio = natural.width > 0 && natural.height > 0 ? natural.height / natural.width : 0.66;
  let width = attrWidth || natural.width || 520;
  let height = attrHeight || Math.round(width * ratio);
  width = Math.max(48, Math.min(width, contentWidth));
  height = Math.max(36, Math.round(width * (height / width)));
  if (height > 800) {
    height = 800;
    width = Math.round(height / ratio);
  }

  const alt = image.getAttribute("alt") || image.getAttribute("title") || "图片";
  let type = mimeToType(blob.type);
  let data = new Uint8Array(await blob.arrayBuffer());

  if (!type) {
    const raster = await rasterizeToPng(src, natural);
    if (!raster) return null;
    type = "png";
    data = raster;
  }

  const asset: ImageAsset = { data, type, width, height, alt };
  (image as HTMLImageElement & { __inkAsset?: ImageAsset | null }).__inkAsset = asset;
  return asset;
}

function imageDimensions(src: string): Promise<{ width: number; height: number }> {
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => resolve({ width: 0, height: 0 });
    image.src = src;
  });
}

function mimeToType(mime: string): ImageAsset["type"] | null {
  switch (mime.toLowerCase()) {
    case "image/png":
      return "png";
    case "image/jpeg":
    case "image/jpg":
      return "jpg";
    case "image/gif":
      return "gif";
    case "image/bmp":
      return "bmp";
    default:
      return null;
  }
}

async function rasterizeToPng(src: string, natural: { width: number; height: number }) {
  try {
    const image = new Image();
    image.crossOrigin = "anonymous";
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("image load failed"));
      image.src = src;
    });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, natural.width || image.naturalWidth || 800);
    canvas.height = Math.max(1, natural.height || image.naturalHeight || 600);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
    if (!blob) return null;
    return new Uint8Array(await blob.arrayBuffer());
  } catch {
    return null;
  }
}

function cssColorToHex(value: string | null | undefined): string | null {
  if (!value) return null;
  const input = value.trim().toLowerCase();
  if (!input || input === "transparent" || input === "inherit" || input === "initial") return null;
  if (/^#[0-9a-f]{3}$/.test(input)) {
    return input
      .slice(1)
      .split("")
      .map(char => char + char)
      .join("")
      .toUpperCase();
  }
  if (/^#[0-9a-f]{6}$/.test(input)) return input.slice(1).toUpperCase();
  if (/^#[0-9a-f]{8}$/.test(input)) return input.slice(1, 7).toUpperCase();
  const rgb = input.match(/^rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)/);
  if (rgb) {
    return [rgb[1], rgb[2], rgb[3]]
      .map(part => Math.max(0, Math.min(255, Math.round(Number(part)))).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
  }
  const named: Record<string, string> = {
    black: "000000",
    white: "FFFFFF",
    red: "FF0000",
    green: "008000",
    blue: "0000FF",
    yellow: "FFFF00",
    gray: "808080",
    grey: "808080",
  };
  return named[input] || null;
}

function isSafeLink(href: string) {
  return /^(https?:|mailto:|tel:|#)/i.test(href) || href.startsWith("/");
}

export function buildLegacyDocFile(options: ExportOptions): { blob: Blob; fileName: string } {
  const page = options.page;
  const widthPt = (page.width * 72) / 25.4;
  const heightPt = (page.height * 72) / 25.4;
  const top = (page.margins.top * 72) / 25.4;
  const right = (page.margins.right * 72) / 25.4;
  const bottom = (page.margins.bottom * 72) / 25.4;
  const left = (page.margins.left * 72) / 25.4;
  const header = (page.headerDistance * 72) / 25.4;
  const footerDistancePt = (page.footerDistance * 72) / 25.4;
  const headerText = page.headerText.trim();
  const footerText = page.footerText.trim();
  const pageNumberField = page.pageNumbers
    ? `<span style="mso-field-code:PAGE">1</span>`
    : "";
  const footer = [footerText, pageNumberField].filter(Boolean).join(" · ");

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(options.title)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]-->
<style>
  @page Section1 {
    size: ${widthPt.toFixed(1)}pt ${heightPt.toFixed(1)}pt;
    margin: ${top.toFixed(1)}pt ${right.toFixed(1)}pt ${bottom.toFixed(1)}pt ${left.toFixed(1)}pt;
    mso-header-margin: ${header.toFixed(1)}pt;
    mso-footer-margin: ${footerDistancePt.toFixed(1)}pt;
    mso-paper-source: 0;
    ${headerText ? "mso-header: h1;" : ""}
    ${footer ? "mso-footer: f1;" : ""}
  }
  div.Section1 { page: Section1; }
  body {
    font-family: "${escapeHtml(page.defaultFont)}", "Microsoft YaHei", sans-serif;
    font-size: ${page.defaultFontSize}pt;
    line-height: ${page.lineSpacing};
    color: #20261f;
  }
  h1 { font-family: "Aptos Display", "${escapeHtml(page.defaultFont)}", sans-serif; font-size: 30pt; color: #16241d; margin: 0 0 14pt; }
  h2 { font-family: "Aptos Display", "${escapeHtml(page.defaultFont)}", sans-serif; font-size: 16pt; color: #23664f; margin: 21pt 0 8pt; }
  h3 { font-size: 13pt; color: #1f2b24; margin: 16pt 0 6pt; }
  h4 { font-size: 11.5pt; color: #2b3830; margin: 13pt 0 5pt; }
  p { margin: 0 0 7pt; line-height: ${page.lineSpacing}; }
  blockquote { margin: 8pt 36pt 13pt; padding-left: 12pt; border-left: 3pt solid #c6a66a; font-style: italic; color: #45534a; }
  ul, ol { margin: 0 0 8pt 18pt; padding-left: 18pt; }
  table { border-collapse: collapse; width: 100%; margin: 10pt 0 14pt; }
  td, th { border: 1px solid #d6dbd3; padding: 5pt 7pt; vertical-align: middle; }
  th { background: #eef3ec; font-weight: bold; }
  img { max-width: 100%; height: auto; }
  hr { border: none; border-top: 1px solid #d6dbd3; margin: 14pt 0; }
  a { color: #23664f; text-decoration: underline; }
  .page-break { page-break-after: always; height: 0; }
  .ink-page-break { page-break-after: always; height: 0; font-size: 0; color: transparent; border: none; }
  .ink-toc { display: none; }
  .ink-image { max-width: 100%; }
  .ink-toc__label, .ink-page-break__label { display: none; }
  ${headerText ? `div.MsoHeader { border-bottom: 1pt solid #d9ded7; font-size: 8.5pt; color: #8b8d82; }` : ""}
  ${footer ? `div.MsoFooter { font-size: 8pt; color: #8b8d82; text-align: center; }` : ""}
</style>
</head>
<body>
<div class="Section1">
${headerText ? `<div style="mso-element:header" id="h1"><p class="MsoHeader">${escapeHtml(headerText)}</p></div>` : ""}
${footer ? `<div style="mso-element:footer" id="f1"><p class="MsoFooter">${footer}</p></div>` : ""}
${options.html}
</div>
</body>
</html>`;

  return {
    blob: new Blob(["\ufeff", html], { type: "application/msword;charset=utf-8" }),
    fileName: `${sanitizeFileName(options.title)}.doc`,
  };
}
