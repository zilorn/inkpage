import {
  Show,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
  type Component,
} from "solid-js";
import { useNavigate } from "@solidjs/router";
import { Focus } from "lucide-solid";
import { AppRail } from "../workspace/AppRail";
import { EditorTopBar } from "./EditorTopBar";
import { Ribbon } from "./Ribbon";
import { PageCanvas } from "@inkpage/doc-render";
import { PreviewCanvas } from "@inkpage/doc-render";
import { PreviewToolbar } from "@inkpage/doc-render";
import { StatusBar, type EditorStats } from "./StatusBar";
import { FindReplacePanel } from "./FindReplacePanel";
import { PageSetupDialog } from "./PageSetupDialog";
import { LinkDialog } from "./LinkDialog";
import { EquationDialog, type EquationSubmit } from "./EquationDialog";
import { TableToolbar } from "./TableToolbar";
import { EquationToolbar } from "./EquationToolbar";
import { EditorContextMenu } from "./EditorContextMenu";
import { StatsDialog } from "./StatsDialog";
import { EditorError, EditorLoading } from "./EditorLoading";
import { DocumentActionDialogs } from "../workspace/DocumentActionDialogs";
import { DeckActionDialogs } from "../deck/DeckActionDialogs";
import { useDocumentLibrary } from "../../hooks/useDocumentLibrary";
import { useDocumentSession } from "../../hooks/useDocumentSession";
import { useEditorInstance } from "../../hooks/useEditorInstance";
import { useEditorHotkeys } from "../../hooks/useEditorHotkeys";
import { useTheme } from "../../hooks/useTheme";
import { useDocumentActions } from "../../hooks/useDocumentActions";
import { useDeckLibrary } from "../../hooks/useDeckLibrary";
import { useDeckActions } from "../../hooks/useDeckActions";
import { railWidth, sidebarCollapsed } from "../../stores/sidebar";
import { getEditorUiState, applyLink, insertImageFile } from "@inkpage/core";
import {
  EQUATION_EDIT_EVENT,
  insertEquation,
  selectedEquation,
  updateEquation,
  type EquationEditRequest,
} from "@inkpage/core";
import type { EditorUiState } from "@inkpage/core";
import type { PageSettings } from "@inkpage/core";
import type { PreviewSnapshot } from "@inkpage/doc-render";
import type { TabId, ViewMode } from "../../types";
import { createDefaultPageSettings, mmToPx } from "@inkpage/core";
import { downloadDocx, downloadLegacyDoc } from "@inkpage/core";
import { notify } from "@inkpage/ui";
import { Button } from "@inkpage/ui";

const EMPTY_STATE: EditorUiState = {
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  code: false,
  superscript: false,
  subscript: false,
  align: null,
  heading: null,
  paragraphStyle: "p",
  bulletList: false,
  orderedList: false,
  blockquote: false,
  fontFamily: "Aptos",
  fontSize: 11,
  color: null,
  highlight: null,
  lineHeight: "1.5",
  indent: 0,
  link: null,
  canUndo: false,
  canRedo: false,
  inTable: false,
  inEquation: false,
  selectedText: "",
};

const EMPTY_STATS: EditorStats = {
  words: 0,
  characters: 0,
  charactersNoSpaces: 0,
  paragraphs: 0,
  readingMinutes: 1,
};

const FALLBACK_PAGE = createDefaultPageSettings();

export const EditorWorkspace: Component<{ docId: string }> = props => {
  const navigate = useNavigate();
  const library = useDocumentLibrary();
  const session = useDocumentSession(props.docId);
  const { theme, toggleTheme } = useTheme();
  const editorApi = useEditorInstance({
    initialHtml: session.initialHtml,
    onUpdate: editor => session.updateHtml(editor.getHTML()),
  });
  const deckLibrary = useDeckLibrary();
  const deckActions = useDeckActions();
  const actions = useDocumentActions({
    beforeDelete: async doc => {
      // Deleting the open document must stop autosave first, otherwise the
      // route cleanup writes the record back into IndexedDB.
      if (doc.id === props.docId) await session.stopSaving();
    },
    onDeleted: doc => {
      if (doc.id === props.docId) navigate("/");
    },
    onRenamed: doc => {
      if (doc.id === props.docId) session.updateTitle(doc.title);
    },
  });

  const [viewMode, setViewMode] = createSignal<ViewMode>("edit");
  const [tab, setTab] = createSignal<TabId>("home");
  const [zoom, setZoom] = createSignal(0.9);
  const [railOpen, setRailOpen] = createSignal(false);
  const [focusMode, setFocusMode] = createSignal(false);
  const [findOpen, setFindOpen] = createSignal(false);
  const [findReplaceMode, setFindReplaceMode] = createSignal(false);
  const [pageSetupOpen, setPageSetupOpen] = createSignal(false);
  const [linkOpen, setLinkOpen] = createSignal(false);
  const [statsOpen, setStatsOpen] = createSignal(false);
  const [snapshot, setSnapshot] = createSignal<PreviewSnapshot | null>(null);
  const [previewPages, setPreviewPages] = createSignal(0);
  const [printPending, setPrintPending] = createSignal(false);
  const [exporting, setExporting] = createSignal(false);
  const [linkContext, setLinkContext] = createSignal({ text: "", href: null as string | null });
  const [equationDialog, setEquationDialog] = createSignal<{
    mode: "insert" | "edit";
    latex: string;
    display: boolean;
    pos: number | null;
  } | null>(null);
  const [contextMenu, setContextMenu] = createSignal<{ x: number; y: number } | null>(null);

  let imageInput: HTMLInputElement | undefined;
  let wordInput: HTMLInputElement | undefined;
  let didFit = false;

  const page = (): PageSettings => session.doc()?.page || FALLBACK_PAGE;
  const stats = () => (editorApi.editor() ? editorApi.stats() : EMPTY_STATS);
  const uiState = createMemo(() => {
    editorApi.revision();
    const editor = editorApi.editor();
    return editor ? getEditorUiState(editor) : EMPTY_STATE;
  });
  const currentHtml = () => editorApi.editor()?.getHTML() || session.initialHtml();

  createEffect(() => {
    const doc = session.doc();
    document.title = doc ? `${doc.title || "无标题文档"} · Inkpage` : "Inkpage";
    if (doc && !didFit) {
      didFit = true;
      window.setTimeout(fitWidth, 120);
    }
  });

  onMount(() => {
    const onResize = () => {
      // Keep the page visible when the browser becomes narrower.
      if (window.innerWidth < 700 && zoom() > 0.8) fitWidth();
    };
    window.addEventListener("resize", onResize);
    const onEquationEdit = (event: Event) => {
      const detail = (event as CustomEvent<EquationEditRequest>).detail;
      if (!detail) return;
      setEquationDialog({ mode: "edit", latex: detail.latex, display: detail.display, pos: detail.pos });
    };
    // The node view dispatches a bubbling event so double-clicking a formula
    // opens the dialog without the extension knowing about Solid.
    document.addEventListener(EQUATION_EDIT_EVENT, onEquationEdit);
    onCleanup(() => {
      window.removeEventListener("resize", onResize);
      document.removeEventListener(EQUATION_EDIT_EVENT, onEquationEdit);
    });
  });

  function fitWidth() {
    const rail = focusMode() ? 0 : railWidth(window.innerWidth);
    const available = Math.max(320, window.innerWidth - rail - 112);
    const pagePixels = mmToPx(page().width);
    setZoom(Math.max(0.5, Math.min(1, available / pagePixels)));
  }

  function openPreview(forPrint = false) {
    const doc = session.doc();
    if (!doc) return;
    setContextMenu(null);
    setFindOpen(false);
    setPrintPending(forPrint);
    setSnapshot({
      html: currentHtml(),
      page: doc.page,
      title: doc.title || "无标题文档",
      key: Date.now(),
    });
    setViewMode("preview");
  }

  function changeView(mode: ViewMode) {
    if (mode === "preview") {
      openPreview(false);
      return;
    }
    setPrintPending(false);
    setViewMode("edit");
    window.setTimeout(() => editorApi.focus(), 40);
  }

  function onPreviewRendered() {
    if (!printPending()) return;
    setPrintPending(false);
    window.setTimeout(() => window.print(), 180);
  }

  async function saveManually() {
    await session.saveNow();
    if (session.saveStatus() === "error") {
      notify.error("保存失败", session.saveError() || "请重试，或先导出 Word 文件备份。");
    } else {
      notify.success("已保存到此浏览器", "自动保存始终保持开启。");
    }
  }

  async function handleExportDocx() {
    const doc = session.doc();
    if (!doc || exporting()) return;
    setExporting(true);
    try {
      const fileName = await downloadDocx({
        html: currentHtml(),
        page: doc.page,
        title: doc.title || "无标题文档",
      });
      notify.success("Word 文档已导出", fileName);
    } catch (error) {
      notify.error("导出失败", error instanceof Error ? error.message : "请稍后重试。");
    } finally {
      setExporting(false);
    }
  }

  function handleExportDoc() {
    const doc = session.doc();
    if (!doc) return;
    try {
      const fileName = downloadLegacyDoc({
        html: currentHtml(),
        page: doc.page,
        title: doc.title || "无标题文档",
      });
      notify.info("已导出兼容格式 .doc", `${fileName} · 建议优先使用 .docx`);
    } catch {
      notify.error("导出失败", "无法生成兼容格式。");
    }
  }

  function requestPrint() {
    openPreview(true);
  }

  function handleEscape() {
    if (contextMenu()) {
      setContextMenu(null);
      return;
    }
    if (findOpen()) {
      setFindOpen(false);
      return;
    }
    if (linkOpen()) {
      setLinkOpen(false);
      return;
    }
    if (pageSetupOpen()) {
      setPageSetupOpen(false);
      return;
    }
    if (statsOpen()) {
      setStatsOpen(false);
      return;
    }
    if (railOpen()) {
      setRailOpen(false);
      return;
    }
    if (focusMode()) {
      setFocusMode(false);
      return;
    }
    if (viewMode() === "preview") {
      changeView("edit");
    }
  }

  useEditorHotkeys(() => ({
    save: () => void saveManually(),
    download: () => void handleExportDocx(),
    print: requestPrint,
    find: () => {
      setContextMenu(null);
      setFindReplaceMode(false);
      setFindOpen(true);
    },
    replace: () => {
      setContextMenu(null);
      setFindReplaceMode(true);
      setFindOpen(true);
    },
    togglePreview: () => changeView(viewMode() === "edit" ? "preview" : "edit"),
    escape: handleEscape,
  }));

  function openImagePicker() {
    imageInput?.click();
  }

  async function insertImage(file: File) {
    const editor = editorApi.editor();
    if (!editor) return;
    try {
      await insertImageFile(editor, file);
      editorApi.refresh();
      notify.success("图片已插入", file.name);
    } catch (error) {
      notify.error("无法插入图片", error instanceof Error ? error.message : "请选择有效的图片文件。");
    } finally {
      if (imageInput) imageInput.value = "";
    }
  }

  function openLinkDialog() {
    const editor = editorApi.editor();
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const text = from === to ? "" : editor.state.doc.textBetween(from, to, " ");
    setLinkContext({ text, href: editor.getAttributes("link").href || null });
    setLinkOpen(true);
  }

  function openEquationDialog() {
    setContextMenu(null);
    setEquationDialog({ mode: "insert", latex: "", display: false, pos: null });
  }

  function editSelectedEquation() {
    const editor = editorApi.editor();
    if (!editor) return;
    const found = selectedEquation(editor);
    if (!found) return;
    setContextMenu(null);
    setEquationDialog({ mode: "edit", latex: found.latex, display: found.display, pos: found.pos });
  }

  function submitEquation(value: EquationSubmit) {
    const editor = editorApi.editor();
    const context = equationDialog();
    setEquationDialog(null);
    if (!editor || !context) return;
    if (context.mode === "edit" && context.pos !== null) {
      updateEquation(
        editor,
        { latex: context.latex, display: context.display, pos: context.pos },
        value.latex,
      );
    } else {
      insertEquation(editor, { latex: value.latex, display: value.display });
    }
    editorApi.refresh();
    window.setTimeout(() => editorApi.focus(), 40);
  }

  function handleEditorContextMenu(event: MouseEvent) {
    const editor = editorApi.editor();
    if (!editor) return;
    event.preventDefault();
    event.stopPropagation();

    const target = event.target instanceof Element ? event.target : null;
    const image = target?.closest("img");
    const equation = target?.closest("[data-ink-equation]");
    let placed = false;

    if (image) {
      try {
        editor.commands.setNodeSelection(editor.view.posAtDOM(image, 0));
        placed = true;
      } catch {
        placed = false;
      }
    } else if (equation) {
      try {
        editor.commands.setNodeSelection(editor.view.posAtDOM(equation, 0));
        placed = true;
      } catch {
        placed = false;
      }
    }

    if (!placed) {
      const coords = editor.view.posAtCoords({ left: event.clientX, top: event.clientY });
      if (coords) {
        const { from, to } = editor.state.selection;
        const insideSelection = from !== to && coords.pos >= from && coords.pos <= to;
        if (!insideSelection) editor.commands.setTextSelection(coords.pos);
      }
    }

    editorApi.refresh();
    setContextMenu({ x: event.clientX, y: event.clientY });
  }

  function applyLinkValue(href: string, text: string) {
    const editor = editorApi.editor();
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const hasSelection = from !== to;
    const selected = editor.state.doc.textBetween(from, to, " ");
    if (hasSelection && text && text !== selected) {
      editor
        .chain()
        .focus()
        .insertContent(text)
        .setLink({ href })
        .run();
    } else {
      applyLink(editor, { href, text, hasSelection });
    }
    setLinkOpen(false);
    editorApi.refresh();
  }

  function removeLink() {
    editorApi.editor()?.chain().focus().extendMarkRange("link").unsetLink().run();
    setLinkOpen(false);
  }

  async function createDocument() {
    const doc = await library.createBlank();
    setRailOpen(false);
    navigate(`/doc/${doc.id}`);
  }

  async function importAnyFile(file: File) {
    try {
      if (/\.(pptx|pptm)$/i.test(file.name)) {
        const { deck, messages } = await deckLibrary.importFile(file);
        setRailOpen(false);
        navigate(`/deck/${deck.id}`);
        const warning = messages.find(
          message => message.includes("跳过") || message.includes("简化"),
        );
        if (warning) notify.warning("已导入，部分对象经过简化", warning);
        else notify.success("PowerPoint 已导入", `${deck.title} · ${deck.slides.length} 页`);
        return;
      }
      const { doc, messages } = await library.importFile(file);
      setRailOpen(false);
      navigate(`/doc/${doc.id}`);
      const warning = messages.find(
        message => message.includes("简化") || message.includes("文本") || message.includes("LibreOffice"),
      );
      if (warning) notify.warning("已导入，版式经过简化", warning);
      else notify.success("Word 文档已导入", doc.title);
    } catch (error) {
      notify.error("导入失败", error instanceof Error ? error.message : "请检查文件格式。");
    } finally {
      if (wordInput) wordInput.value = "";
    }
  }

  async function createDeck() {
    const next = await deckLibrary.createBlank();
    setRailOpen(false);
    navigate(`/deck/${next.id}`);
  }

  function handleDrop(event: DragEvent) {
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    event.preventDefault();
    if (file.type.startsWith("image/")) void insertImage(file);
    else void importAnyFile(file);
  }

  function onDragOver(event: DragEvent) {
    if (event.dataTransfer?.types.includes("Files")) {
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    }
  }

  return (
    <div
      class="app-shell editor-shell"
      data-focus={focusMode() ? "true" : undefined}
      data-rail-open={railOpen() ? "true" : undefined}
      data-rail-collapsed={sidebarCollapsed() ? "true" : undefined}
      data-mode={viewMode()}
    >
      <AppRail
        documents={library.documents()}
        decks={deckLibrary.decks()}
        activeDocId={props.docId}
        activeNav="editor"
        theme={theme()}
        actions={actions}
        deckActions={deckActions}
        onNew={() => void createDocument()}
        onNewDeck={() => void createDeck()}
        onImport={() => wordInput?.click()}
        onToggleTheme={toggleTheme}
        onClose={() => setRailOpen(false)}
      />
      <Show when={railOpen()}>
        <div class="rail-scrim" onClick={() => setRailOpen(false)} />
      </Show>

      <main class="app-main editor-main">
        <Show
          when={!session.loading()}
          fallback={
            <div class="editor-fallback">
              <EditorLoading />
            </div>
          }
        >
          <Show
            when={session.doc()}
            fallback={
              <div class="editor-fallback">
                <EditorError
                  message={session.error() || "文档不存在或已被删除。"}
                  onBack={() => navigate("/")}
                  onRetry={() => void session.reload()}
                />
              </div>
            }
          >
            {doc => (
              <>
                <EditorTopBar
                  title={doc().title}
                  onTitle={title => session.updateTitle(title)}
                  onTitleBlur={() => {
                    if (!doc().title.trim()) session.updateTitle("无标题文档");
                  }}
                  saveStatus={session.saveStatus()}
                  lastSavedAt={session.lastSavedAt()}
                  viewMode={viewMode()}
                  onViewMode={changeView}
                  canUndo={uiState().canUndo}
                  canRedo={uiState().canRedo}
                  onUndo={() => editorApi.editor()?.chain().focus().undo().run()}
                  onRedo={() => editorApi.editor()?.chain().focus().redo().run()}
                  onFind={() => {
                    setFindReplaceMode(false);
                    setFindOpen(true);
                  }}
                  onSave={() => void saveManually()}
                  onExportDocx={() => void handleExportDocx()}
                  onExportDoc={() => handleExportDoc()}
                  onPrint={requestPrint}
                  exporting={exporting()}
                  onMenu={() => setRailOpen(true)}
                />

                <Show
                  when={viewMode() === "edit"}
                  fallback={
                    <PreviewToolbar
                      title={doc().title}
                      pageCount={previewPages()}
                      rendering={false}
                      exporting={exporting()}
                      onEdit={() => changeView("edit")}
                      onPrint={requestPrint}
                      onExport={() => void handleExportDocx()}
                    />
                  }
                >
                  <Ribbon
                    editor={editorApi.editor()}
                    state={uiState()}
                    page={page()}
                    tab={tab()}
                    onTab={setTab}
                    stats={stats()}
                    spellcheck={editorApi.spellcheck()}
                    onToggleSpellcheck={() =>
                      editorApi.setSpellcheck(!editorApi.spellcheck())
                    }
                    onOpenFind={replace => {
                      setFindReplaceMode(Boolean(replace));
                      setFindOpen(true);
                    }}
                    onOpenPageSetup={() => setPageSetupOpen(true)}
                    onRequestImage={openImagePicker}
                    onOpenLink={openLinkDialog}
                    onRequestEquation={openEquationDialog}
                    onOpenStats={() => setStatsOpen(true)}
                    onPageChange={next => {
                      session.updatePage(next);
                      editorApi.refresh();
                    }}
                    viewMode={viewMode()}
                    onViewMode={changeView}
                    zoom={zoom()}
                    onZoom={setZoom}
                    onFitWidth={fitWidth}
                    theme={theme()}
                    onToggleTheme={toggleTheme}
                    focusMode={focusMode()}
                    onToggleFocus={() => setFocusMode(value => !value)}
                  />
                </Show>

                <div class="editor-body" onDragOver={onDragOver} onDrop={handleDrop}>
                  <div class="editor-stage-wrap" data-mode={viewMode()}>
                    <div class="editor-edit-layer">
                      <PageCanvas page={page()} zoom={zoom()}>
                        <div
                          class="editor-host"
                          ref={editorApi.mount}
                          onContextMenu={handleEditorContextMenu}
                        />
                      </PageCanvas>
                    </div>
                    <Show when={viewMode() === "preview" ? snapshot() : null}>
                      {preview => (
                        <PreviewCanvas
                          snapshot={preview()}
                          zoom={zoom()}
                          onPages={setPreviewPages}
                          onRendered={onPreviewRendered}
                          onBack={() => changeView("edit")}
                        />
                      )}
                    </Show>
                  </div>

                  <Show when={viewMode() === "edit" && uiState().inTable && editorApi.editor()}>
                    <TableToolbar editor={editorApi.editor()!} />
                  </Show>

                  <Show when={viewMode() === "edit" && uiState().inEquation && editorApi.editor()}>
                    <EquationToolbar editor={editorApi.editor()!} onEdit={editSelectedEquation} />
                  </Show>

                  <Show when={findOpen()}>
                    <FindReplacePanel
                      editor={editorApi.editor()}
                      initialReplace={findReplaceMode()}
                      revision={editorApi.revision()}
                      onRefresh={editorApi.refresh}
                      onClose={() => setFindOpen(false)}
                    />
                  </Show>

                  <Show when={focusMode()}>
                    <button
                      type="button"
                      class="focus-exit"
                      onClick={() => setFocusMode(false)}
                    >
                      <Focus size={14} />
                      退出专注
                    </button>
                  </Show>
                </div>

                <Show when={viewMode() === "edit" ? contextMenu() : null}>
                  {point => (
                    <Show when={editorApi.editor()}>
                      {editor => (
                        <EditorContextMenu
                          editor={editor()}
                          x={point().x}
                          y={point().y}
                          onClose={() => setContextMenu(null)}
                          onRequestImage={openImagePicker}
                          onEditLink={openLinkDialog}
                          onRequestEquation={openEquationDialog}
                          onEditEquation={editSelectedEquation}
                          onError={(title, detail) => notify.error(title, detail)}
                        />
                      )}
                    </Show>
                  )}
                </Show>

                <StatusBar
                  stats={stats()}
                  page={page()}
                  saveStatus={session.saveStatus()}
                  pageCount={previewPages()}
                  zoom={zoom()}
                  viewMode={viewMode()}
                  onZoom={setZoom}
                  onFitWidth={fitWidth}
                  onOpenStats={() => setStatsOpen(true)}
                />
              </>
            )}
          </Show>
        </Show>
      </main>

      <input
        ref={imageInput}
        type="file"
        accept="image/*"
        class="sr-only"
        onChange={event => {
          const file = event.currentTarget.files?.[0];
          if (file) void insertImage(file);
        }}
      />
      <input
        ref={wordInput}
        type="file"
        accept=".doc,.docx,.docm,.rtf,.pptx,.pptm"
        class="sr-only"
        onChange={event => {
          const file = event.currentTarget.files?.[0];
          if (file) void importAnyFile(file);
        }}
      />

      <PageSetupDialog
        open={pageSetupOpen()}
        page={page()}
        onClose={() => setPageSetupOpen(false)}
        onSave={next => {
          session.updatePage(next);
          editorApi.refresh();
          notify.success("页面设置已应用");
        }}
      />
      <LinkDialog
        open={linkOpen()}
        selectedText={linkContext().text}
        existingHref={linkContext().href}
        onClose={() => setLinkOpen(false)}
        onApply={(href, text) => applyLinkValue(href, text)}
        onRemove={removeLink}
      />
      <Show when={equationDialog()} keyed>
        {context => (
          <EquationDialog
            mode={context.mode}
            initialLatex={context.latex}
            initialDisplay={context.display}
            onClose={() => setEquationDialog(null)}
            onSubmit={submitEquation}
          />
        )}
      </Show>
      <StatsDialog
        open={statsOpen()}
        stats={stats()}
        page={page()}
        title={session.doc()?.title || "无标题文档"}
        onClose={() => setStatsOpen(false)}
      />
      <DocumentActionDialogs actions={actions} />
      <DeckActionDialogs actions={deckActions} />
    </div>
  );
};
