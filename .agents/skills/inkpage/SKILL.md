---
name: inkpage
description: Use when changing Inkpage's SolidStart workspace, Tiptap editor, DOCX import/export, Word pagination preview, page settings, IndexedDB persistence, or the legacy .doc conversion endpoint.
---

# Inkpage development

## Read first

- Product scope and known limits: `README.md`.
- Must-follow commands and constraints: `AGENTS.md`.
- This skill is for non-obvious implementation details; do not duplicate its contents in UI code.

## Architecture

- `apps/web/src/routes/` → workspace home, editor route and the legacy `.doc` conversion endpoint.
- `apps/web/src/components/workspace/` → rail, workspace home, document cards, templates.
- `apps/web/src/components/editor/` → editor shell, Ribbon, dialogs, table tools and context menu.
- `apps/web/src/hooks/`, `apps/web/src/stores/` → Solid session, library and UI state.
- `packages/core/src/` → document types, page geometry, Tiptap extensions/actions, context-menu model, DOCX import/export/meta, IndexedDB storage, demo documents and download wrappers.
- `packages/ui/src/` → Button, Modal, Popover, Field, Toast and Dialogs, plus `styles/tokens.css` and `styles/ui.css`.
- `packages/doc-render/src/` → `PageCanvas`, `PreviewCanvas`, `PreviewToolbar`, `useDocxPreview` and the page/preview/print CSS.
- `apps/web/src/styles/` → base reset, workspace, editor shell and app print CSS.

## Data flow

- Workspace: `apps/web/src/stores/documents.ts` loads IndexedDB → `useDocumentLibrary` exposes docs and CRUD/import.
- Editor: `useDocumentSession` loads one record, autosaves HTML after ~900 ms; `useEditorInstance` owns the Tiptap instance.
- Preview: `editor.getHTML()` → `buildDocxBlob()` in `packages/core` → `docx-preview` in `packages/doc-render`; preview does not equal the editing DOM.
- Import: `.docx` → Mammoth + `packages/core/src/docx-meta.ts`; `.doc` → `/api/doc-convert`, then DOCX or HTML result.
- Export: `packages/core/src/docx-export.ts` maps HTML runs/paragraphs/tables/images to `docx`; `.doc` is Word-compatible HTML, not binary OLE.

## Non-obvious pitfalls

- **Do not use a JSX element as both `Show when` and its child.** Solid reads the getter twice and duplicates hydratable nodes (lucide icons caused `template is not a function`). Capture JSX once or test a boolean instead.
- Keep the editor page mounted in preview mode. Hiding it with CSS preserves the ProseMirror instance; unmounting leaves the next edit blank.
- `StarterKit` already includes link/underline; `TextStyleKit` includes color, font, size and line height. Do not register duplicate extensions.
- Paragraph indent/line height are HTML `data-*` attributes rendered by `BlockFormatting` in `packages/core/src/editor.ts`. Export reads the attributes; keep both sides in sync.
- `packages/core/src/docx-meta.ts` must read OOXML relationship elements without a `w:` prefix. Use namespace-agnostic lookup for `Relationship` and header/footer parts.
- Word PAGE fields are blank in docx-preview. `packages/doc-render/src/useDocxPreview.ts` fills them in the preview DOM only; never write static page numbers into the export.
- Imported footer text strips `第 页`/`Page` wrappers while setting `pageNumbers`; avoid duplicating the field on re-export.
- The word-extractor fallback is text-only. LibreOffice is optional and only improves `.doc`; never make the app fail when it is absent.
- Seed the sample document once (`inkpage.seeded`). Do not reseed after the user deletes all docs.
- A new SolidStart route in dev may need a dev-server restart before it appears.
- `packages/ui/src/Popover` portals its panel into `document.body` with fixed coordinates. Do not put the panel back inline: the top bar's `backdrop-filter` stacking context and the ribbon body's `overflow: hidden` hid the export and color menus. Raising `z-index` on `.editor-topbar`/`.ribbon` only trades one clipping bug for mobile-rail layering problems.
- The editor context menu (`EditorContextMenu`) is also portalled to `document.body` with fixed coordinates. Its keyboard handling lives on a `document` capture listener while open: the contenteditable reclaims focus after the `contextmenu` event, so focusing the panel alone is unreliable. Right-click is intercepted only on `.editor-host`, so native menus still work in inputs and outside the editor.
- The rail collapse preference lives in `apps/web/src/stores/sidebar.ts` (`inkpage.sidebar.collapsed`), read at module load so the first paint is already correct. The shell carries `data-rail-collapsed`, which swaps `--rail-width`; the icon-only styling is scoped to `@media (min-width: 1081px)`, so the ≤1080px drawer must keep the full rail. Keep `COLLAPSED_RAIL_WIDTH` in the store in sync with `--rail-collapsed-width`, and use `railWidth()` (not a hardcoded 252) when fitting the page.
- The sidebar document menu (`DocumentContextMenu`) reuses `.ctx-menu` styling and lives in `AppRail`, but its dialogs do not: `Modal` is not portalled and the rail is a clipped fixed drawer below 1080px, so `DocumentActionDialogs` must render at page level.
- Deleting the open document from the sidebar must call `session.stopSaving()` first (`useDocumentActions` `beforeDelete`). Otherwise the pending 900 ms autosave or the editor route cleanup writes the record back into IndexedDB after the delete.
- A self-closing menu must run its action before closing. Solid's `Show` accessor throws once `when` is falsy, so `onClose()` first breaks handlers that read `menu()` (the `DocumentContextMenu` `run` helper orders it action-first).
- `docx` `ImageRun` requires a supported type; SVG/WebP must be rasterized first. Keep data-URL images modest.
- The print path prints the rendered preview pages only; `apps/web/src/styles/print.css` hides app chrome and `packages/doc-render/src/styles/print.css` controls preview pagination.
- Workspace packages are consumed as TypeScript source; their `package.json` exports point at `src`, so there is no per-package build step. CSS is exported as `@inkpage/ui/tokens.css`, `@inkpage/ui/styles.css` and `@inkpage/doc-render/styles.css`, and imported in `apps/web/src/app.css`.
- `docx-preview` is dynamically imported by `@inkpage/doc-render`. On a cold Vite start the optimizer would otherwise discover it late and cache a jszip chunk without the CJS interop helpers. Keep `optimizeDeps.include` in `apps/web/vite.config.ts` and the matching `docx-preview`/`jszip` devDependencies in `@inkpage/web`.
- The production build output lives in `apps/web/.output`; `pnpm start` runs it from the app package.

## Verification

1. `pnpm typecheck && pnpm build`.
2. Browser smoke test at `/`: create/open a doc, type, wait for saved state.
3. Open the demo doc, switch to preview, confirm A4 pagination and page numbers; export `.docx`.
4. Validate the DOCX: `unzip -t file.docx`; check `word/document.xml`, `word/header*.xml`, `word/footer*.xml` with an XML parser.
5. Legacy `.doc`: POST a real OLE sample to `/api/doc-convert`; confirm JSON and the fallback message.
6. Remove any temporary sample files/debug routes before committing.

## Known limits

No track changes, comments, footnotes, columns, complex fields, equations, embedded OLE, macros, or digital signatures. DOCX import is semantic (Mammoth), not pixel-identical; `.doc` export is compatibility HTML.
