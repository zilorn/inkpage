---
name: inkpage
description: Use when changing Inkpage's SolidStart workspace, Tiptap Word editor, DOCX import/export, Word pagination preview, page settings, the deck/slide editor, PPTX import/export, slide rendering, IndexedDB persistence, or the legacy .doc conversion endpoint.
---

# Inkpage development

## Read first

- Product scope and known limits: `README.md`.
- Must-follow commands and constraints: `AGENTS.md`.
- This skill is for non-obvious implementation details; do not duplicate its contents in UI code.

## Architecture

- `apps/web/src/routes/` → workspace home, `/doc/[id]` Word editor, `/deck/[id]` deck editor and the legacy `.doc` conversion endpoint.
- `apps/web/src/components/workspace/` → rail, workspace home, document/deck cards and templates.
- `apps/web/src/components/editor/` → Word editor shell, Ribbon, dialogs, table tools and context menu.
- `apps/web/src/components/deck/` → deck editor shell, slide rail, formatting toolbar, top bar and action dialogs.
- `apps/web/src/hooks/`, `apps/web/src/stores/` → Solid sessions, document/deck libraries and UI state.
- `packages/core/src/` → document types, page geometry, Tiptap extensions/actions, context-menu model, DOCX import/export/meta, IndexedDB storage, demo documents and download wrappers.
- `packages/core/src/slides/` → slide/deck model, themes, layouts, demo and template decks, PPTX import/export and slide typography/geometry helpers.
- `packages/core/src/equation.ts` (LaTeX → OMML) and `equation-editor.ts` (equation nodes + KaTeX node views) hold the formula feature; `apps/web/src/components/editor/EquationDialog.tsx` and `EquationToolbar.tsx` are its UI.
- `packages/ui/src/` → Button, Modal, Popover, Field, Toast and Dialogs, plus `styles/tokens.css` and `styles/ui.css`.
- `packages/doc-render/src/` → `PageCanvas`, `PreviewCanvas`, `PreviewToolbar`, `useDocxPreview` and the page/preview/print CSS.
- `packages/ppt-render/src/` → `SlideSurface`, `SlideCanvas`, `SlideThumbnail`, `DeckPreview`, `Presenter`, `printDeck` and slide/preview/presenter/print CSS.
- `apps/web/src/styles/` → base reset, workspace, editor shell, deck shell and app print CSS.

## Data flow

- Workspace: `apps/web/src/stores/documents.ts` loads IndexedDB → `useDocumentLibrary` exposes docs and CRUD/import.
- Editor: `useDocumentSession` loads one record, autosaves HTML after ~900 ms; `useEditorInstance` owns the Tiptap instance.
- Preview: `editor.getHTML()` → `buildDocxBlob()` in `packages/core` → `docx-preview` in `packages/doc-render`; preview does not equal the editing DOM.
- Import: `.docx` → Mammoth + `packages/core/src/docx-meta.ts`; `.doc` → `/api/doc-convert`, then DOCX or HTML result.
- Export: `packages/core/src/docx-export.ts` maps HTML runs/paragraphs/tables/images to `docx`; `.doc` is Word-compatible HTML, not binary OLE.
- Decks: `stores/decks.ts` loads IndexedDB → `useDeckLibrary`; `useDeckSession` autosaves one deck after ~900 ms. Slide geometry is stored in percentages of a pt-sized canvas; `ppt-render` renders the same model at thumbnail, editor, preview and presentation sizes.
- PowerPoint import: `.pptx` → JSZip + DOMParser → `Slide[]` in `packages/core/src/slides/pptx-import.ts`; export: native deck → `pptxgenjs` in `pptx-export.ts`. PowerPoint preview/presentation uses the native model, not a second renderer.
- Equations: the node stores only `data-latex`; `latexToMathComponents()` builds `docx` Math elements (OMML) at export time, and the editor renders the same source with KaTeX.

## Non-obvious pitfalls

- **Do not use a JSX element as both `Show when` and its child.** Solid reads the getter twice and duplicates hydratable nodes (lucide icons caused `template is not a function`). Capture JSX once or test a boolean instead.
- Keep the editor page mounted in preview mode. Hiding it with CSS preserves the ProseMirror instance; unmounting leaves the next edit blank.
- `StarterKit` already includes link/underline; `TextStyleKit` includes color, font, size and line height. Do not register duplicate extensions.
- Paragraph indent/line height are HTML `data-*` attributes rendered by `BlockFormatting` in `packages/core/src/editor.ts`. Export reads the attributes; keep both sides in sync.
- `packages/core/src/docx-meta.ts` must read OOXML relationship elements without a `w:` prefix. Use namespace-agnostic lookup for `Relationship` and header/footer parts.
- Word PAGE fields are blank in docx-preview. `packages/doc-render/src/useDocxPreview.ts` fills them in the preview DOM only; never write static page numbers into the export.
- Imported footer text strips `第 页`/`Page` wrappers while setting `pageNumbers`; avoid duplicating the field on re-export.
- The word-extractor fallback is text-only. LibreOffice is optional and only improves `.doc`; never make the app fail when it is absent.
- Seed the sample document once (`inkpage.seeded`) and the sample deck once (`inkpage.decks.seeded`). Do not reseed after the user deletes everything.
- A new SolidStart route in dev may need a dev-server restart before it appears. Directly deep-linking `/deck/inkpage-demo-deck` before first-run seeding finishes can show “找不到这份演示文稿”; the deck is being seeded and 重试 succeeds.
- **Use Solid `Index`, not `For`, for `slide.elements`, the slide rail and deck preview slides.** Every keystroke replaces the edited element object; `For` is keyed by identity and would tear down the live contenteditable, losing focus and caret.
- Slide text is plain paragraphs separated by `\n`, edited through one contenteditable per text box. `readEditableText` in `packages/ppt-render/src/text.ts` normalizes browser `<div>/<br>` output; keep the focus guard around the `innerHTML` sync effect and rebuild the canonical DOM on blur, otherwise Chromium leaves phantom empty bullet lines while typing.
- Slide rendering is proportional: positions/sizes are `%`, font sizes are `(pt / deckWidth) * 100cqw`. A 960pt deck is 960×540. Do not hardcode px sizes in slide CSS.
- Shape geometry allows hairlines (`0.05%`); text/image minimum sizes must not be applied to decorative rules (`clampElementGeometry` branches on `kind`). The two-content divider is `0.12%` wide.
- PPTX export colors must be 6-digit hex. `pptxgenjs` logs a warning and writes black for `rgba(...)`; dark theme `accentSoft` values are pre-blended hex for this reason. Fonts written to PPTX are names only, so imported font stacks include the theme fallback.
- Native shape fill must win over `tone` on export (`element.fill || resolveTone(...)`). The renderer already does this; using `tone` first makes a colour chosen in the toolbar export as the theme accent instead.
- PPTX shape presets live in the `prst` **attribute** of `a:prstGeom`, not a child element. Read `child(properties, "prstGeom")?.getAttribute("prst")`; looking for a `prst` child collapses every ellipse, rounded rectangle and line to `rect` on import.
- PPTX import coordinates are EMU. The root transform is identity (1 EMU → 1 EMU); groups compose `ext/chExt` ratios. `p:sldId` uses `r:id` (read it with `getAttributeNS`), not the numeric slide id. Bullet detection ignores blank `buNone` paragraphs, and whitespace-only runs are trimmed, otherwise blank spacer lines strip bullets on round-trip.
- Imported slides keep per-slide backgrounds; text without an explicit color gets a per-slide light/dark default. Charts/SmartArt, EMF/WMF art and legacy `.ppt` are skipped/refused with a message.
- Slide background images are data URLs stored in `SlideBackground`; the toolbar writes them from a hidden file input. Keep them under the 8 MB limit and export through `slideBackground()` so the PPTX background and editor CSS stay in sync.
- The deck editor carries a `预览版` badge in the top bar (`deck-preview-badge`). It denotes feature maturity, not the `编辑 / 预览` view mode; do not wire it to view switching.
- `pptxgenjs` is dynamically imported by core export. Keep `optimizeDeps.include` for it in `apps/web/vite.config.ts` and the `pptxgenjs` devDependency in `@inkpage/web`.
- Prints of decks inject a deck-sized `@page` via `printDeck()` and rely on `packages/ppt-render/src/styles/print.css` plus the deck rules in `apps/web/src/styles/print.css`. Each slide is one page; the editor rail/toolbar must stay hidden.
- Imported decks set `slideNumbers: false` and keep exported page-number text as static elements; native decks render numbers from the model (never double-add them on export).
- Deck storage shares the Word DB: `packages/core/src/storage.ts` is at DB version 2 and creates both `documents` and `decks` stores in one upgrade. Do not open the DB at version 1 anywhere.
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
- Equation nodes are atoms that only persist `data-latex`; never let KaTeX's DOM leak into `renderHTML` or every save stores kilobytes of `katex-html` markup.
- `docx` exposes a native OMML builder (`Math`, `MathFraction`, `MathRadical`, `MathSum`, `MathIntegral`, …); `MathLimitLower` is exported but missing from its `MathComponent` union, so `\lim`-style limits need one documented cast. There is no matrix/`m:m` builder — matrix and aligned environments degrade to linear text on purpose.
- `docx-preview` renders OMML as MathML. Chromium lays fractions out at the compact script size, so `.preview-pages .docx-wrapper math` in `packages/doc-render/src/styles/render.css` scales it up and picks a real math font; without that rule formulas look half the size of body text.
- `Button` captures `children` once (`const label = local.children`), so a dialog that stays mounted while its mode changes keeps a stale label. `EquationDialog` is mounted per open (`Show … keyed`); reuse that pattern instead of toggling an `open` prop.
- `Modal` focuses the first focusable element, which in a dialog with a symbol palette is a palette button. Mark the real first field with `data-autofocus`.

## Verification

1. `pnpm typecheck && pnpm build`.
2. Browser smoke test at `/`: create/open a doc, type, wait for saved state.
3. Open the demo doc, switch to preview, confirm A4 pagination and page numbers; export `.docx`.
4. Formulas: insert an inline and a display equation, re-open one from the floating toolbar, then check preview — the equation must render as MathML (from OMML), not as text.
5. Validate the DOCX: `unzip -t file.docx`; check `word/document.xml`, `word/header*.xml`, `word/footer*.xml` with an XML parser.
6. Deck smoke test: open the demo deck or a template, edit text, wait for saved, insert an image and a picture background, insert a rectangle/rounded rectangle/ellipse/line and change one shape fill, add/duplicate/reorder/delete a slide, switch layout and theme, open the notes pane and write per-slide notes, preview all slides, enter/exit presentation with arrows/Esc.
7. Export `.pptx`: `unzip -t`; parse `ppt/presentation.xml` (`sldSz`), slide count and `ppt/slides/*.xml` text/bullets/colors/shape presets/background image. Re-import the exported file and confirm pictures, image backgrounds, shape kinds and fills survive.
8. Import a real `.pptx` with text, bullets, an image, a table and notes; confirm the summary/messages and rendered slides.
9. Legacy `.doc`: POST a real OLE sample to `/api/doc-convert`; confirm JSON and the fallback message.
10. Remove any temporary sample files/debug routes before committing.

## Known limits

No track changes, comments, footnotes, columns, complex fields, embedded OLE, macros, or digital signatures. DOCX import is semantic (Mammoth), not pixel-identical; `.doc` export is compatibility HTML. Equations cover fractions, radicals, scripts, n-ary sums/integrals, delimiters and symbols; matrices, accents and multi-line alignment degrade to linear text, and Mammoth drops existing OMML on import (the import result warns about it).

Decks: no animations, transitions, charts, SmartArt, audio/video, masters/layout inheritance, per-character rich text, comments or revision tracking. Shapes are limited to rectangles, rounded rectangles, ellipses and lines with solid fills; rotation, grouping, gradients, shadows and freeform paths are not editable. PPTX import is semantic and group/master effects may be simplified; `.ppt` is refused. Presenter notes are edited from the deck toolbar and saved/exported with the deck.
