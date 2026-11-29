import type { ImportResult } from "./types";
import { importDocxBuffer } from "./docx-import";
import { importHtmlDocument, importLegacyDocBuffer, importRtfDocument } from "./legacy-import";

const MAX_FILE_BYTES = 30 * 1024 * 1024;

export async function importWordFile(file: File): Promise<ImportResult> {
  if (file.size === 0) throw new Error("文件为空，请选择有效的 Word 文档。");
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("文件超过 30 MB。请压缩图片或拆分文档后再导入。");
  }

  const buffer = await file.arrayBuffer();
  const extension = file.name.split(".").pop()?.toLowerCase() || "";
  const signature = new Uint8Array(buffer.slice(0, 8));
  const isZip = signature[0] === 0x50 && signature[1] === 0x4b;
  const isOle =
    signature[0] === 0xd0 &&
    signature[1] === 0xcf &&
    signature[2] === 0x11 &&
    signature[3] === 0xe0;
  const isPdf = signature[0] === 0x25 && signature[1] === 0x50 && signature[2] === 0x44;
  const head = new TextDecoder("utf-8").decode(buffer.slice(0, 512)).trimStart();

  if (isPdf) {
    throw new Error("暂不支持 PDF。请选择 .docx 或 .doc 文件。");
  }

  if (isZip) {
    return importDocxBuffer(buffer, file.name, extension === "doc" ? "doc" : "docx");
  }

  if (!isOle && (/^<!doctype html/i.test(head) || /^<html[\s>]/i.test(head) || extension === "html" || extension === "htm")) {
    return importHtmlDocument(buffer, file.name);
  }

  if (!isOle && (head.startsWith("{\\rtf") || extension === "rtf")) {
    return importRtfDocument(buffer, file.name);
  }

  if (isOle) {
    if (extension === "docx" || extension === "docm") {
      throw new Error("该 .docx 可能受密码保护或已损坏，无法读取。");
    }
    return importLegacyDocBuffer(buffer, file.name);
  }

  if (extension === "doc") {
    return importLegacyDocBuffer(buffer, file.name);
  }

  throw new Error("无法识别文件格式。请选择 .docx 或 .doc 文档。");
}
