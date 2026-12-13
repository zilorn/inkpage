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
import { LoaderCircle } from "lucide-solid";
import { AppRail } from "../workspace/AppRail";
import { DocumentActionDialogs } from "../workspace/DocumentActionDialogs";
import { EditorError, EditorLoading } from "../editor/EditorLoading";
import { DeckTopBar } from "./DeckTopBar";
import { SlideRail } from "./SlideRail";
import { DeckToolbar } from "./DeckToolbar";
import { DeckNotes } from "./DeckNotes";
import { DeckActionDialogs } from "./DeckActionDialogs";
import {
  DeckPreview,
  DeckPreviewToolbar,
  Presenter,
  SlideCanvas,
  printDeck,
} from "@inkpage/ppt-render";
import {
  addSlide,
  applyLayout,
  createImageElement,
  createShapeElement,
  createTextElement,
  downloadPptx,
  duplicateSlide,
  getDeckTheme,
  moveSlide,
  removeSlide,
  removeSlideElement,
  setSlideBackground,
  updateSlide,
  updateSlideElement,
} from "@inkpage/core";
import type { Slide, SlideElement, SlideLayoutId, SlideShapeKind } from "@inkpage/core";
import { useDeckLibrary } from "../../hooks/useDeckLibrary";
import { useDeckSession } from "../../hooks/useDeckSession";
import { useDeckActions } from "../../hooks/useDeckActions";
import { useDocumentLibrary } from "../../hooks/useDocumentLibrary";
import { useDocumentActions } from "../../hooks/useDocumentActions";
import { useTheme } from "../../hooks/useTheme";
import { sidebarCollapsed } from "../../stores/sidebar";
import { notify } from "@inkpage/ui";
import type { ViewMode } from "../../types";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export const DeckWorkspace: Component<{ deckId: string }> = props => {
  const navigate = useNavigate();
  const docLibrary = useDocumentLibrary();
  const deckLibrary = useDeckLibrary();
  const session = useDeckSession(props.deckId);
  const docActions = useDocumentActions();
  const deckActions = useDeckActions({
    beforeDelete: async deck => {
      // Stop autosave before the record disappears, or the route cleanup
      // writes it back into IndexedDB.
      if (deck.id === props.deckId) await session.stopSaving();
    },
    onDeleted: deck => {
      if (deck.id === props.deckId) navigate("/");
    },
    onRenamed: deck => {
      if (deck.id === props.deckId) session.updateTitle(deck.title);
    },
  });
  const { theme, toggleTheme } = useTheme();

  const [viewMode, setViewMode] = createSignal<ViewMode>("edit");
  const [railOpen, setRailOpen] = createSignal(false);
  const [notesOpen, setNotesOpen] = createSignal(false);
  const [activeIndex, setActiveIndex] = createSignal(0);
  const [selectedId, setSelectedId] = createSignal<string | null>(null);
  const [presenting, setPresenting] = createSignal(false);
  const [presentIndex, setPresentIndex] = createSignal(0);
  const [exporting, setExporting] = createSignal(false);
  const [printPending, setPrintPending] = createSignal(false);
  const [busy, setBusy] = createSignal<string | null>(null);

  let imageInput: HTMLInputElement | undefined;
  let backgroundInput: HTMLInputElement | undefined;
  let fileInput: HTMLInputElement | undefined;

  const deck = () => session.deck();
  const deckTheme = createMemo(() => getDeckTheme(deck()?.themeId));
  const activeSlide = createMemo<Slide | null>(() => deck()?.slides[activeIndex()] ?? null);
  const selectedElement = createMemo<SlideElement | null>(
    () => activeSlide()?.elements.find(element => element.id === selectedId() && !element.locked) ?? null,
  );

  createEffect(() => {
    const current = deck();
    document.title = current ? `${current.title || "未命名演示"} · Inkpage` : "Inkpage";
  });

  createEffect(() => {
    const count = deck()?.slides.length ?? 0;
    if (count > 0 && activeIndex() > count - 1) setActiveIndex(count - 1);
  });

  createEffect(() => {
    if (viewMode() !== "preview" || !printPending()) return;
    setPrintPending(false);
    const current = deck();
    if (!current) return;
    // Let the preview commit before the print dialog measures the pages.
    window.setTimeout(() => printDeck(current), 320);
  });

  onMount(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      if (mod && key === "s" && !event.shiftKey) {
        event.preventDefault();
        void saveManually();
        return;
      }
      if (mod && key === "s" && event.shiftKey) {
        event.preventDefault();
        void handleExport();
        return;
      }
      if (mod && key === "p") {
        event.preventDefault();
        requestPrint();
        return;
      }
      if (event.key === "Escape") {
        if (presenting()) return;
        if (railOpen()) {
          setRailOpen(false);
          return;
        }
        if (viewMode() === "preview") {
          setViewMode("edit");
          return;
        }
        setSelectedId(null);
        return;
      }
      if (mod || viewMode() !== "edit") return;

      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;

      if ((event.key === "Delete" || event.key === "Backspace") && selectedId()) {
        event.preventDefault();
        deleteSelected();
      } else if (event.key === "PageDown") {
        event.preventDefault();
        nextSlide();
      } else if (event.key === "PageUp") {
        event.preventDefault();
        previousSlide();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    onCleanup(() => window.removeEventListener("keydown", onKeyDown));
  });

  function patchActiveSlide(updater: (slide: Slide) => Slide) {
    session.update(current => {
      const index = activeIndex();
      const slide = current.slides[index];
      if (!slide) return current;
      return updateSlide(current, index, updater(slide));
    });
  }

  function patchElement(id: string, patch: Partial<SlideElement>) {
    patchActiveSlide(slide => updateSlideElement(slide, id, patch));
  }

  function handleGeometry(id: string, box: Pick<SlideElement, "x" | "y" | "w" | "h">) {
    patchActiveSlide(slide => updateSlideElement(slide, id, box));
  }

  function selectSlide(index: number) {
    setActiveIndex(index);
    setSelectedId(null);
  }

  function nextSlide() {
    const count = deck()?.slides.length ?? 0;
    if (count > 0) selectSlide(Math.min(activeIndex() + 1, count - 1));
  }

  function previousSlide() {
    selectSlide(Math.max(activeIndex() - 1, 0));
  }

  function handleAddSlide(layout: SlideLayoutId) {
    const index = activeIndex();
    session.update(current => addSlide(current, layout, index + 1));
    setActiveIndex(Math.min(index + 1, (deck()?.slides.length ?? 1) - 1));
    setSelectedId(null);
  }

  function handleDuplicateSlide(index: number) {
    session.update(current => duplicateSlide(current, index));
    setActiveIndex(Math.min(index + 1, (deck()?.slides.length ?? 1) - 1));
    setSelectedId(null);
  }

  function handleDeleteSlide(index: number) {
    if ((deck()?.slides.length ?? 1) <= 1) {
      notify.info("至少保留一页", "演示文稿需要至少一页幻灯片。");
      return;
    }
    session.update(current => removeSlide(current, index));
    setActiveIndex(Math.max(0, Math.min(index, (deck()?.slides.length ?? 1) - 1)));
    setSelectedId(null);
  }

  function handleMoveSlide(from: number, to: number) {
    session.update(current => moveSlide(current, from, to));
    setActiveIndex(to);
    setSelectedId(null);
  }

  function handleLayout(layout: SlideLayoutId) {
    patchActiveSlide(slide => applyLayout(slide, layout));
    setSelectedId(null);
  }

  function handleTheme(themeId: string) {
    session.update(current =>
      current.themeId === themeId ? current : { ...current, themeId },
    );
  }

  function handleResetBackground() {
    patchActiveSlide(slide => setSlideBackground(slide, { type: "theme" }));
  }

  function handleBackgroundColor(color: string) {
    patchActiveSlide(slide => setSlideBackground(slide, { type: "color", color }));
  }

  function insertText() {
    const element = createTextElement({ x: 20, y: 44, w: 40, h: 14, fontSize: 22 });
    patchActiveSlide(slide => ({ ...slide, elements: [...slide.elements, element] }));
    setSelectedId(element.id);
  }

  function insertShape(shape: SlideShapeKind) {
    const element = createShapeElement(shape);
    patchActiveSlide(slide => ({ ...slide, elements: [...slide.elements, element] }));
    setSelectedId(element.id);
  }

  function deleteSelected() {
    const id = selectedId();
    if (!id) return;
    patchActiveSlide(slide => removeSlideElement(slide, id));
    setSelectedId(null);
  }

  async function insertImage(file: File) {
    const current = deck();
    if (!current) return;
    if (!file.type.startsWith("image/")) {
      notify.error("请选择图片", "支持 PNG、JPEG、GIF、WebP 等浏览器可显示的图片。");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      notify.error("图片太大", "请选择小于 8 MB 的图片，避免演示文件过大。");
      return;
    }
    setBusy("正在插入图片…");
    try {
      const src = await readFileAsDataUrl(file);
      const size = await imageSize(src);
      const slideWidth = current.size.width;
      const slideHeight = current.size.height;
      let w = 42;
      let h = (w * slideWidth * size.height) / (slideHeight * size.width);
      if (h > 68) {
        h = 68;
        w = (h * slideHeight * size.width) / (slideWidth * size.height);
      }
      const element = createImageElement(src, {
        x: (100 - w) / 2,
        y: (100 - h) / 2,
        w,
        h,
        fit: "contain",
      });
      patchActiveSlide(slide => ({ ...slide, elements: [...slide.elements, element] }));
      setSelectedId(element.id);
      notify.success("图片已插入", "拖动选框可以调整位置与大小。");
    } catch (cause) {
      notify.error("无法插入图片", cause instanceof Error ? cause.message : "请选择有效的图片文件。");
    } finally {
      setBusy(null);
      if (imageInput) imageInput.value = "";
    }
  }

  async function applyBackgroundImage(file: File) {
    if (!file.type.startsWith("image/")) {
      notify.error("请选择图片", "支持 PNG、JPEG、WebP 等浏览器可显示的图片。");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      notify.error("图片太大", "请选择小于 8 MB 的图片，避免演示文件过大。");
      return;
    }
    setBusy("正在设置背景图片…");
    try {
      const src = await readFileAsDataUrl(file);
      await imageSize(src);
      patchActiveSlide(slide => setSlideBackground(slide, { type: "image", src }));
      notify.success("已应用图片背景", "可在「背景」菜单中恢复主题背景。");
    } catch (cause) {
      notify.error(
        "无法设置背景图片",
        cause instanceof Error ? cause.message : "请选择有效的图片文件。",
      );
    } finally {
      setBusy(null);
      if (backgroundInput) backgroundInput.value = "";
    }
  }

  async function importFile(file: File) {
    const name = file.name.toLowerCase();
    const isPresentation = /\.(pptx|pptm)$/.test(name);
    const isWord = /\.(docx?|docm|rtf)$/.test(name);
    if (!isPresentation && !isWord) {
      notify.error("不支持的文件类型", "请选择 .pptx、.docx 或 .doc 文件。");
      return;
    }
    setBusy(isPresentation ? "正在解析演示文稿…" : "正在解析 Word 文档…");
    try {
      if (isPresentation) {
        const { deck: imported, messages } = await deckLibrary.importFile(file);
        navigate(`/deck/${imported.id}`);
        const warning = messages.find(message => message.includes("跳过") || message.includes("简化"));
        if (warning) notify.warning("已导入，部分对象经过简化", warning);
        else notify.success("PowerPoint 已导入", `${imported.title} · ${imported.slides.length} 页`);
      } else {
        const { doc, messages } = await docLibrary.importFile(file);
        navigate(`/doc/${doc.id}`);
        const warning = messages.find(
          message => message.includes("简化") || message.includes("文本") || message.includes("LibreOffice"),
        );
        if (warning) notify.warning("已导入，但版式经过简化", warning);
        else notify.success("Word 文档已导入", doc.title);
      }
    } catch (cause) {
      notify.error("导入失败", cause instanceof Error ? cause.message : "请检查文件格式。");
    } finally {
      setBusy(null);
      if (fileInput) fileInput.value = "";
    }
  }

  async function saveManually() {
    await session.saveNow();
    if (session.saveStatus() === "error") {
      notify.error("保存失败", session.saveError() || "请重试，或先导出 .pptx 备份。");
    } else {
      notify.success("已保存到此浏览器", "自动保存始终保持开启。");
    }
  }

  async function handleExport() {
    const current = deck();
    if (!current || exporting()) return;
    setExporting(true);
    try {
      const fileName = await downloadPptx(current);
      notify.success("PowerPoint 演示已导出", fileName);
    } catch (cause) {
      notify.error("导出失败", cause instanceof Error ? cause.message : "请稍后重试。");
    } finally {
      setExporting(false);
    }
  }

  function requestPrint() {
    setPrintPending(true);
    if (viewMode() !== "preview") setViewMode("preview");
  }

  function handlePresent() {
    setPresentIndex(activeIndex());
    setPresenting(true);
  }

  async function createDocument() {
    const doc = await docLibrary.createBlank();
    setRailOpen(false);
    navigate(`/doc/${doc.id}`);
  }

  async function createDeck() {
    const next = await deckLibrary.createBlank();
    setRailOpen(false);
    navigate(`/deck/${next.id}`);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    if (file.type.startsWith("image/")) void insertImage(file);
    else void importFile(file);
  }

  function onDragOver(event: DragEvent) {
    if (event.dataTransfer?.types.includes("Files")) {
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    }
  }

  return (
    <div
      class="app-shell deck-shell"
      data-rail-open={railOpen() ? "true" : undefined}
      data-rail-collapsed={sidebarCollapsed() ? "true" : undefined}
      data-mode={viewMode()}
    >
      <AppRail
        documents={docLibrary.documents()}
        decks={deckLibrary.decks()}
        activeDeckId={props.deckId}
        activeNav="deck"
        theme={theme()}
        actions={docActions}
        deckActions={deckActions}
        onNew={() => void createDocument()}
        onNewDeck={() => void createDeck()}
        onImport={() => fileInput?.click()}
        onToggleTheme={toggleTheme}
        onClose={() => setRailOpen(false)}
      />
      <Show when={railOpen()}>
        <div class="rail-scrim" onClick={() => setRailOpen(false)} />
      </Show>

      <main class="app-main deck-main">
        <Show
          when={!session.loading()}
          fallback={
            <div class="editor-fallback">
              <EditorLoading />
            </div>
          }
        >
          <Show
            when={session.deck()}
            fallback={
              <div class="editor-fallback">
                <EditorError
                  message={session.error() || "演示文稿不存在或已被删除。"}
                  onBack={() => navigate("/")}
                  onRetry={() => void session.reload()}
                />
              </div>
            }
          >
            {current => (
              <>
                <DeckTopBar
                  title={current().title}
                  slideCount={current().slides.length}
                  onTitle={title => session.updateTitle(title)}
                  onTitleBlur={() => {
                    if (!current().title.trim()) session.updateTitle("未命名演示");
                  }}
                  saveStatus={session.saveStatus()}
                  lastSavedAt={session.lastSavedAt()}
                  viewMode={viewMode()}
                  onViewMode={mode => {
                    if (mode === "edit") setPrintPending(false);
                    if (mode === "preview") setSelectedId(null);
                    setViewMode(mode);
                  }}
                  onPresent={handlePresent}
                  onSave={() => void saveManually()}
                  onExport={() => void handleExport()}
                  onPrint={requestPrint}
                  exporting={exporting()}
                  onMenu={() => setRailOpen(true)}
                />

                <Show
                  when={viewMode() === "edit"}
                  fallback={
                    <>
                      <DeckPreviewToolbar
                        title={current().title}
                        slideCount={current().slides.length}
                        exporting={exporting()}
                        onEdit={() => setViewMode("edit")}
                        onPrint={requestPrint}
                        onExport={() => void handleExport()}
                      />
                      <div class="deck-preview-wrap">
                        <DeckPreview deck={current()} />
                      </div>
                    </>
                  }
                >
                  <DeckToolbar
                    selected={selectedElement()}
                    layout={activeSlide()?.layout || "blank"}
                    theme={deckTheme()}
                    backgroundCustom={activeSlide()?.background.type !== "theme"}
                    onLayout={handleLayout}
                    onTheme={handleTheme}
                    onFormat={patch => {
                      const id = selectedId();
                      if (id) patchElement(id, patch);
                    }}
                    onInsertImage={() => imageInput?.click()}
                    onInsertShape={insertShape}
                    onInsertText={insertText}
                    onDelete={deleteSelected}
                    onResetBackground={handleResetBackground}
                    onBackgroundColor={handleBackgroundColor}
                    onBackgroundImage={() => backgroundInput?.click()}
                    notesOpen={notesOpen()}
                    onToggleNotes={() => setNotesOpen(open => !open)}
                  />

                  <div class="deck-editor">
                    <SlideRail
                      slides={current().slides}
                      theme={deckTheme()}
                      size={current().size}
                      slideNumbers={current().slideNumbers}
                      activeIndex={activeIndex()}
                      onSelect={selectSlide}
                      onAdd={handleAddSlide}
                      onDuplicate={handleDuplicateSlide}
                      onDelete={handleDeleteSlide}
                      onMove={handleMoveSlide}
                    />

                    <div class="deck-stage" onDragOver={onDragOver} onDrop={onDrop}>
                      <div class="deck-canvas-frame">
                        <Show
                          when={activeSlide()}
                          fallback={<div class="deck-stage__empty">这一页还没有内容。</div>}
                        >
                          {slide => (
                            <SlideCanvas
                              slide={slide()}
                              theme={deckTheme()}
                              size={current().size}
                              index={activeIndex()}
                              showNumber={current().slideNumbers}
                              editable
                              selectedId={selectedId()}
                              onSelect={setSelectedId}
                              onTextInput={(id, text) => patchElement(id, { text })}
                              onElementChange={handleGeometry}
                            />
                          )}
                        </Show>
                      </div>
                      <div class="deck-stage__meta">
                        第 {activeIndex() + 1} / {current().slides.length} 页 · {deckTheme().name} ·{" "}
                        {aspectLabel(current().size)}
                      </div>
                    </div>

                    <Show when={notesOpen()}>
                      <DeckNotes
                        slide={activeSlide()}
                        index={activeIndex()}
                        total={current().slides.length}
                        onInput={text => {
                          patchActiveSlide(slide =>
                            (slide.notes ?? "") === text ? slide : { ...slide, notes: text },
                          );
                        }}
                        onClose={() => setNotesOpen(false)}
                      />
                    </Show>
                  </div>
                </Show>
              </>
            )}
          </Show>
        </Show>
      </main>

      <input
        ref={imageInput}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml"
        class="sr-only"
        onChange={event => {
          const file = event.currentTarget.files?.[0];
          if (file) void insertImage(file);
        }}
      />
      <input
        ref={backgroundInput}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        class="sr-only"
        onChange={event => {
          const file = event.currentTarget.files?.[0];
          if (file) void applyBackgroundImage(file);
        }}
      />
      <input
        ref={fileInput}
        type="file"
        accept=".doc,.docx,.docm,.rtf,.pptx,.pptm"
        class="sr-only"
        onChange={event => {
          const file = event.currentTarget.files?.[0];
          if (file) void importFile(file);
        }}
      />

      <Show when={presenting() && deck()}>
        {current => (
          <Presenter
            deck={current()}
            startIndex={presentIndex()}
            onClose={() => setPresenting(false)}
          />
        )}
      </Show>

      <Show when={busy()}>
        <div class="busy-overlay">
          <div class="busy-card">
            <span class="busy-card__spinner">
              <LoaderCircle size={19} class="ui-spin" />
            </span>
            <div>
              <strong>{busy()}</strong>
              <p>正在处理，请稍候。</p>
            </div>
          </div>
        </div>
      </Show>

      <DocumentActionDialogs actions={docActions} />
      <DeckActionDialogs actions={deckActions} />
    </div>
  );
};

function aspectLabel(size: { width: number; height: number }) {
  const ratio = size.width / size.height;
  if (Math.abs(ratio - 16 / 9) < 0.01) return "16:9";
  if (Math.abs(ratio - 4 / 3) < 0.01) return "4:3";
  return `${Math.round(size.width)} × ${Math.round(size.height)} pt`;
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("无法读取图片文件。"));
    reader.readAsDataURL(file);
  });
}

function imageSize(src: string) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => reject(new Error("图片格式无法识别。"));
    image.src = src;
  });
}
