import type { ImportResult } from "./types";
import { createDefaultPageSettings } from "./page";
import { importDocxBuffer, sanitizeImportedHtml } from "./docx-import";
import { escapeHtml } from "./utils";

interface LegacyApiResponse {
  kind: "docx" | "html";
  data?: string;
  html?: string;
  title?: string;
  messages?: string[];
  method?: "libreoffice" | "text";
  error?: string;
}

export async function importLegacyDocBuffer(
  buffer: ArrayBuffer,
  fileName: string,
): Promise<ImportResult> {
  const form = new FormData();
  form.append("file", new Blob([buffer]), fileName);

  let response: Response;
  try {
    response = await fetch("/api/doc-convert", { method: "POST", body: form });
  } catch {
    throw new Error("无法连接文档转换服务，请检查网络后重试。");
  }

  const payload = (await response.json().catch(() => null)) as LegacyApiResponse | null;
  if (!response.ok || !payload || payload.error) {
    throw new Error(payload?.error || "旧版 .doc 转换失败，请尝试在 Word 中另存为 .docx 后再导入。");
  }

  const messages = payload.messages ?? [];
  const title = payload.title || fileName.replace(/\.docx?$/i, "") || "导入的文档";

  if (payload.kind === "docx" && payload.data) {
    const docxBuffer = base64ToArrayBuffer(payload.data);
    const converted = await importDocxBuffer(docxBuffer, `${title}.docx`, "doc", messages);
    return { ...converted, title, messages: dedupe(converted.messages) };
  }

  if (payload.kind === "html" && payload.html) {
    return {
      html: sanitizeImportedHtml(payload.html),
      title,
      page: createDefaultPageSettings(),
      messages: dedupe(messages),
      source: "doc",
    };
  }

  throw new Error("转换服务返回了无法识别的数据。");
}

export function importHtmlDocument(buffer: ArrayBuffer, fileName: string): ImportResult {
  const html = new TextDecoder("utf-8").decode(buffer);
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const title =
    parsed.querySelector("title")?.textContent?.trim() ||
    fileName.replace(/\.(doc|html?)$/i, "") ||
    "导入的文档";
  const body = parsed.body?.innerHTML || "<p></p>";
  return {
    html: sanitizeImportedHtml(body),
    title,
    page: createDefaultPageSettings(),
    messages: ["已按 Word 兼容 HTML 导入，复杂版式可能与原文件略有差异。"],
    source: "doc",
  };
}

export function importRtfDocument(buffer: ArrayBuffer, fileName: string): ImportResult {
  const rtf = new TextDecoder("windows-1252").decode(buffer);
  const text = rtfToPlainText(rtf);
  const paragraphs = text
    .split(/\n{2,}/)
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => `<p>${escapeHtml(part).replace(/\n/g, "<br>")}</p>`)
    .join("");

  return {
    html: paragraphs || "<p></p>",
    title: fileName.replace(/\.(doc|rtf)$/i, "") || "导入的文档",
    page: createDefaultPageSettings(),
    messages: ["RTF / .doc 兼容文本已导入。若需保留完整版式，请在 Word 中另存为 .docx。"],
    source: "doc",
  };
}

function rtfToPlainText(rtf: string) {
  let output = rtf;
  output = output.replace(/\\u(-?\d+)\??/g, (_, code: string) => {
    const value = Number(code);
    return String.fromCharCode(value < 0 ? value + 65536 : value);
  });
  output = output.replace(/\\'([0-9a-f]{2})/gi, (_, hex: string) =>
    String.fromCharCode(Number.parseInt(hex, 16)),
  );
  output = output.replace(/\\par[d]?\b/g, "\n\n");
  output = output.replace(/\\line\b/g, "\n");
  output = output.replace(/\\tab\b/g, "\t");
  output = output.replace(/\{\\\*[^{}]*\}/g, "");
  output = output.replace(/\\[a-z]+-?\d*\s?/gi, "");
  output = output.replace(/\\([\\{}])/g, "$1");
  output = output.replace(/[{}]/g, "");
  return output
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function base64ToArrayBuffer(base64: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes.buffer;
}

function dedupe(messages: string[]) {
  return Array.from(new Set(messages.filter(Boolean)));
}
