export function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Render plain slide text as one block element per line. Keeping real block
 * elements (instead of `<br>`) is what lets the bullet style apply per line
 * both in the static renderer and inside the contenteditable editor.
 */
export function textToHtml(text: string) {
  return text
    .split(/\r?\n/)
    .map(line => `<div class="ppt-line">${escapeHtml(line)}</div>`)
    .join("");
}

/**
 * Read the plain text out of a contenteditable field without the stray
 * line-break rules of `innerText`. Browsers insert `<div>`, `<p>` or `<br>`
 * depending on the editing action, so handle each node explicitly.
 */
export function readEditableText(root: HTMLElement): string {
  const lines: string[] = [];
  let current = "";
  const push = () => {
    lines.push(current);
    current = "";
  };

  for (const child of Array.from(root.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      const parts = (child.textContent || "").split("\n");
      parts.forEach((part, index) => {
        if (index > 0) push();
        current += part;
      });
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;
    const element = child as HTMLElement;
    if (element.tagName === "BR") {
      push();
    } else if (element.tagName === "DIV" || element.tagName === "P") {
      if (current) push();
      // Chromium leaves trailing <br> nodes inside the block when Enter creates a
      // new paragraph, and its innerText can end with more than one "\n". Strip
      // them all; the block itself is already one line in the model.
      current = (element.innerText ?? element.textContent ?? "").replace(/\n+$/, "");
      push();
    } else {
      current += element.innerText ?? element.textContent ?? "";
    }
  }

  if (current || lines.length === 0) push();
  return lines.join("\n").replace(/\u00a0/g, " ");
}
