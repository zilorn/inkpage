import { execFile } from "node:child_process";
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const MAX_BYTES = 30 * 1024 * 1024;

export async function POST({ request }: { request: Request }) {
  try {
    const form = await request.formData();
    const value = form.get("file");
    if (!value || typeof value === "string" || typeof value.arrayBuffer !== "function") {
      return json({ error: "没有收到文件。" }, 400);
    }

    const file = value as File;
    if (file.size === 0) return json({ error: "文件为空。" }, 400);
    if (file.size > MAX_BYTES) return json({ error: "文件超过 30 MB，无法转换。" }, 413);

    const buffer = Buffer.from(await file.arrayBuffer());
    const fileName = file.name || "document.doc";
    const baseTitle = fileName.replace(/\.(docx?|rtf)$/i, "").replace(/[_-]+/g, " ").trim() || "导入的文档";
    const soffice = await resolveSoffice();
    const messages: string[] = [];

    if (soffice && (isOle(buffer) || isRtf(buffer))) {
      const converted = await convertWithLibreOffice(soffice, buffer, fileName);
      if (converted) {
        messages.push("旧版 .doc 已通过 LibreOffice 完整转换为 Word 格式。");
        return json({
          kind: "docx",
          data: converted.toString("base64"),
          title: baseTitle,
          messages,
          method: "libreoffice",
        });
      }
      messages.push("LibreOffice 转换未成功，已改用文本兼容模式。");
    } else {
      messages.push("当前服务未启用 LibreOffice，旧版 .doc 以文本兼容模式导入。");
    }

    if (!isOle(buffer)) {
      return json(
        {
          error:
            "该文件不是可识别的旧版 Word 二进制文档。请尝试在 Word 中另存为 .docx 后再导入。",
        },
        422,
      );
    }

    const WordExtractor = (await import("word-extractor")).default;
    const extractor = new WordExtractor();
    const document = await extractor.extract(buffer);
    const body = normalizeText(document.getBody?.() || "");
    const headers = normalizeText(document.getHeaders?.() || "");
    const footers = normalizeText(document.getFooters?.() || "");
    const notes = normalizeText(document.getFootnotes?.() || "");
    const html = legacyTextToHtml(body, headers, footers, notes);
    messages.push("旧版 .doc 已按文本导入，复杂版式、图片与域可能简化。若需完整保真，请在 Word 中另存为 .docx。");

    return json({
      kind: "html",
      html,
      title: baseTitle,
      messages,
      method: "text",
    });
  } catch (error) {
    console.error("[doc-convert]", error);
    return json(
      {
        error:
          "旧版 .doc 解析失败。文件可能已加密、损坏，或使用了暂不支持的 OLE 变体。请尝试另存为 .docx。",
      },
      422,
    );
  }
}

async function convertWithLibreOffice(binary: string, buffer: Buffer, fileName: string) {
  let directory = "";
  try {
    directory = await mkdtemp(join(tmpdir(), "inkpage-doc-"));
    const profile = join(directory, "profile");
    const outDir = join(directory, "out");
    const input = join(directory, fileName.toLowerCase().endsWith(".rtf") ? "input.rtf" : "input.doc");
    await writeFile(input, buffer);
    await mkdir(profile, { recursive: true });
    await mkdir(outDir, { recursive: true });

    await execFileAsync(
      binary,
      [
        `-env:UserInstallation=${pathToFileURL(profile).href}`,
        "--headless",
        "--norestore",
        "--nolockcheck",
        "--nodefault",
        "--invisible",
        "--convert-to",
        "docx",
        "--outdir",
        outDir,
        input,
      ],
      {
        timeout: 45_000,
        maxBuffer: 8 * 1024 * 1024,
        env: { ...process.env, HOME: profile },
      },
    );

    const output = await readFile(join(outDir, "input.docx"));
    if (output.byteLength > 0 && output[0] === 0x50 && output[1] === 0x4b) {
      return output;
    }
    return null;
  } catch {
    return null;
  } finally {
    if (directory) {
      await rm(directory, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}

async function resolveSoffice() {
  const candidates = [
    process.env.LIBREOFFICE_PATH,
    "/usr/bin/soffice",
    "/usr/bin/libreoffice",
    "/usr/local/bin/soffice",
    "/opt/libreoffice/program/soffice",
    "/Applications/LibreOffice.app/Contents/MacOS/soffice",
  ].filter((value): value is string => Boolean(value));

  for (const candidate of candidates) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      // Try the next known location.
    }
  }

  for (const command of ["soffice", "libreoffice"]) {
    try {
      const { stdout } = await execFileAsync(command, ["--version"], { timeout: 4_000 });
      if (stdout) return command;
    } catch {
      // Not present on PATH.
    }
  }
  return null;
}

function legacyTextToHtml(body: string, headers: string, footers: string, notes: string) {
  const sections: string[] = [];
  if (headers) sections.push(`<p><strong>页眉</strong></p>${toParagraphs(headers)}`);
  sections.push(toParagraphs(body) || "<p></p>");
  if (footers) sections.push(`<hr><p><strong>页脚</strong></p>${toParagraphs(footers)}`);
  if (notes) sections.push(`<hr><p><strong>脚注</strong></p>${toParagraphs(notes)}`);
  return sections.join("\n");
}

function toParagraphs(text: string) {
  return text
    .split(/\r?\n/)
    .map(line => line.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim())
    .map(line => (line ? `<p>${escapeHtml(line)}</p>` : "<p></p>"))
    .join("");
}

function normalizeText(value: string) {
  return value.replace(/\u0000/g, "").replace(/\r\n/g, "\n").trim();
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function isOle(buffer: Buffer) {
  return buffer.length > 8 && buffer[0] === 0xd0 && buffer[1] === 0xcf && buffer[2] === 0x11 && buffer[3] === 0xe0;
}

function isRtf(buffer: Buffer) {
  return buffer.subarray(0, 5).toString("ascii") === "{\\rtf";
}


function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
