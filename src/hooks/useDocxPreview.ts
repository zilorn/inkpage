import { createEffect, createSignal, type Accessor } from "solid-js";
import type { PreviewSnapshot } from "../lib/types";
import { buildDocxBlob } from "../lib/docx-export";

export function useDocxPreview(options: {
  snapshot: Accessor<PreviewSnapshot | null>;
  onPages?: (pages: number) => void;
  onRendered?: () => void;
}) {
  const [rendering, setRendering] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [pageCount, setPageCount] = createSignal(0);
  const [hostsReady, setHostsReady] = createSignal(0);
  const [retryTick, setRetryTick] = createSignal(0);

  let host: HTMLElement | undefined;
  let styleHost: HTMLElement | undefined;
  let renderSequence = 0;

  function attachHost(element: HTMLElement) {
    host = element;
    setHostsReady(value => value + 1);
  }

  function attachStyleHost(element: HTMLElement) {
    styleHost = element;
  }

  async function render(snapshot: PreviewSnapshot) {
    if (!host) return;
    const run = ++renderSequence;
    setRendering(true);
    setError(null);
    try {
      const blob = await buildDocxBlob({
        html: snapshot.html,
        page: snapshot.page,
        title: snapshot.title,
      });
      if (run !== renderSequence || !host) return;

      const { renderAsync } = await import("docx-preview");
      if (run !== renderSequence || !host) return;

      host.replaceChildren();
      styleHost?.replaceChildren();
      await renderAsync(blob, host, styleHost, {
        className: "docx",
        inWrapper: true,
        breakPages: true,
        ignoreWidth: false,
        ignoreHeight: false,
        ignoreFonts: false,
        renderHeaders: true,
        renderFooters: true,
        renderFootnotes: true,
        renderEndnotes: true,
        useBase64URL: true,
        renderChanges: false,
        renderComments: false,
        experimental: true,
        hideWrapperOnPrint: true,
        ignoreLastRenderedPageBreak: false,
      });

      if (run !== renderSequence) return;
      const pages = Math.max(1, host.querySelectorAll("section.docx").length);
      fillPreviewPageNumbers(host, snapshot.page.pageNumbers, snapshot.page.pageNumberFormat, pages);
      setPageCount(pages);
      options.onPages?.(pages);
      options.onRendered?.();
    } catch (cause) {
      if (run !== renderSequence) return;
      console.error("[preview]", cause);
      setError(cause instanceof Error ? cause.message : "预览生成失败。");
    } finally {
      if (run === renderSequence) setRendering(false);
    }
  }

  createEffect(() => {
    const snapshot = options.snapshot();
    hostsReady();
    retryTick();
    if (!snapshot || !host) return;
    void render(snapshot);
  });

  return {
    rendering,
    error,
    pageCount,
    attachHost,
    attachStyleHost,
    retry: () => setRetryTick(value => value + 1),
  };
}

/**
 * Word writes page numbers as PAGE fields. docx-preview renders the surrounding
 * static text but does not evaluate field codes, which leaves a visible gap.
 * Fill the gap in the preview only; the exported DOCX keeps the real field so
 * Word can update it normally.
 */
function fillPreviewPageNumbers(
  host: HTMLElement,
  enabled: boolean,
  format: "page" | "pageOfTotal",
  pages: number,
) {
  if (!enabled) return;
  const sections = Array.from(host.querySelectorAll("section.docx"));
  sections.forEach((section, index) => {
    const footer = section.querySelector("footer");
    if (!footer) return;
    const current = index + 1;
    const label =
      format === "pageOfTotal"
        ? `第 ${current} 页 / 共 ${pages} 页`
        : `第 ${current} 页`;
    let text = (footer.textContent || "").trim();
    if (/第\s*页\s*\/\s*共\s*页/.test(text)) {
      text = text.replace(/第\s*页\s*\/\s*共\s*页/, label);
    } else if (/第\s*页/.test(text)) {
      text = text.replace(/第\s*页/, label);
    } else {
      text = text ? `${text} · ${label}` : label;
    }
    footer.replaceChildren(document.createTextNode(text));
  });
}
