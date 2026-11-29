import {
  For,
  Show,
  createMemo,
  createSignal,
  onMount,
  type Component,
} from "solid-js";
import { useNavigate } from "@solidjs/router";
import {
  ArrowRight,
  Clock3,
  FileText,
  Import,
  LoaderCircle,
  Plus,
  SearchX,
  Sparkles,
  Upload,
  WandSparkles,
} from "lucide-solid";
import { AppRail } from "./AppRail";
import { WorkspaceTopBar } from "./WorkspaceTopBar";
import { DocumentCard, NewDocumentCard } from "./DocumentCard";
import { TemplateCard } from "./TemplateCard";
import { DOCUMENT_TEMPLATES, type DocumentTemplate } from "../../lib/demo";
import { useDocumentLibrary } from "../../hooks/useDocumentLibrary";
import { useTheme } from "../../hooks/useTheme";
import { sidebarCollapsed } from "../../stores/sidebar";
import { notify } from "../ui/Toast";
import { ConfirmDialog, PromptDialog } from "../ui/Dialogs";
import { Button, Spinner } from "../ui/Button";
import { downloadDocx } from "../../services/export";
import {
  countWords,
  formatRelativeTime,
  plainTextExcerpt,
  stripHtml,
} from "../../lib/utils";
import type { DocRecord } from "../../lib/types";

type Filter = "all" | "recent" | "word";

export const WorkspaceHome: Component = () => {
  const library = useDocumentLibrary();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();

  const [query, setQuery] = createSignal("");
  const [filter, setFilter] = createSignal<Filter>("all");
  const [railOpen, setRailOpen] = createSignal(false);
  const [busy, setBusy] = createSignal<string | null>(null);
  const [dragActive, setDragActive] = createSignal(false);
  const [renameTarget, setRenameTarget] = createSignal<DocRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = createSignal<DocRecord | null>(null);

  let fileInput: HTMLInputElement | undefined;
  let dragDepth = 0;

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 5) return "夜深了";
    if (hour < 11) return "早上好";
    if (hour < 13) return "中午好";
    if (hour < 18) return "下午好";
    return "晚上好";
  };

  const today = () =>
    new Date().toLocaleDateString("zh-CN", {
      month: "long",
      day: "numeric",
      weekday: "long",
    });

  const totalWords = createMemo(() =>
    library.documents().reduce((sum, doc) => sum + countWords(stripHtml(doc.html)), 0),
  );

  const mostRecent = createMemo(() => library.documents()[0]);

  const filteredDocuments = createMemo(() => {
    const needle = query().trim().toLowerCase();
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return library.documents().filter(doc => {
      if (filter() === "recent" && doc.updatedAt < sevenDaysAgo) return false;
      if (filter() === "word" && doc.source !== "docx" && doc.source !== "doc") return false;
      if (!needle) return true;
      const haystack = `${doc.title} ${plainTextExcerpt(doc.html, 600)}`.toLowerCase();
      return haystack.includes(needle);
    });
  });

  onMount(() => {
    if (window.location.hash === "#templates") {
      window.setTimeout(() => {
        document.getElementById("templates")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 180);
    }
  });

  function openFilePicker() {
    fileInput?.click();
  }

  async function handleImport(file: File) {
    setBusy("正在解析 Word 文档…");
    try {
      const { doc, messages } = await library.importFile(file);
      const warning = messages.find(
        message => message.includes("简化") || message.includes("文本") || message.includes("LibreOffice"),
      );
      if (warning) notify.warning("已导入，但版式经过简化", warning);
      else notify.success("Word 文档已导入", `${doc.title} · 可继续编辑并导出`);
      navigate(`/doc/${doc.id}`);
    } catch (error) {
      notify.error("无法导入这份文档", error instanceof Error ? error.message : "请检查文件格式。");
    } finally {
      setBusy(null);
      if (fileInput) fileInput.value = "";
    }
  }

  async function handleNew() {
    setBusy("正在准备一张新纸…");
    try {
      const doc = await library.createBlank();
      navigate(`/doc/${doc.id}`);
    } catch {
      notify.error("新建文档失败", "请刷新页面后重试。");
    } finally {
      setBusy(null);
    }
  }

  async function handleTemplate(template: DocumentTemplate) {
    setBusy("正在套用模板…");
    try {
      const doc = await library.createFromTemplate(template);
      navigate(`/doc/${doc.id}`);
    } catch {
      notify.error("无法使用此模板");
    } finally {
      setBusy(null);
    }
  }

  async function handleRename(value: string) {
    const doc = renameTarget();
    if (!doc) return;
    await library.rename(doc, value);
    setRenameTarget(null);
    notify.success("已重命名", value);
  }

  async function handleDelete() {
    const doc = deleteTarget();
    if (!doc) return;
    await library.remove(doc.id);
    setDeleteTarget(null);
    notify.success("文档已删除", doc.title);
  }

  async function handleDuplicate(doc: DocRecord) {
    const copy = await library.duplicate(doc);
    notify.success("已创建副本", copy.title);
  }

  async function handleDownload(doc: DocRecord) {
    setBusy("正在生成 Word 文件…");
    try {
      const fileName = await downloadDocx({
        html: doc.html,
        page: doc.page,
        title: doc.title,
      });
      notify.success("已导出 Word 文档", fileName);
    } catch {
      notify.error("导出失败", "请稍后重试。");
    } finally {
      setBusy(null);
    }
  }

  function onDragEnter(event: DragEvent) {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    dragDepth += 1;
    setDragActive(true);
  }

  function onDragOver(event: DragEvent) {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  }

  function onDragLeave(event: DragEvent) {
    event.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) setDragActive(false);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    dragDepth = 0;
    setDragActive(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) void handleImport(file);
  }

  return (
    <div
      class="app-shell workspace-shell"
      data-rail-open={railOpen() ? "true" : undefined}
      data-rail-collapsed={sidebarCollapsed() ? "true" : undefined}
    >
      <AppRail
        documents={library.documents()}
        activeNav="workspace"
        theme={theme()}
        onNew={() => void handleNew()}
        onImport={openFilePicker}
        onToggleTheme={toggleTheme}
        onClose={() => setRailOpen(false)}
      />
      <Show when={railOpen()}>
        <div class="rail-scrim" onClick={() => setRailOpen(false)} />
      </Show>

      <main class="app-main">
        <WorkspaceTopBar
          query={query()}
          onQuery={setQuery}
          onMenu={() => setRailOpen(true)}
          onNew={() => void handleNew()}
          onImport={openFilePicker}
          importing={Boolean(busy())}
        />

        <div
          class="workspace-scroll"
          onDragEnter={onDragEnter}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          <div class="workspace-content">
            <section class="ws-hero">
              <div class="ws-hero__copy">
                <p class="ws-eyebrow">
                  <span>{today()}</span>
                  <i />
                  <span>个人工作区</span>
                </p>
                <h1>
                  {greeting()}，把想法
                  <br />
                  写成一份<span>体面的文档</span>。
                </h1>
                <p class="ws-hero__lede">
                  在一个安静的工作区里写作、排版与预览。自动保存在此浏览器，随时导出为真正的
                  Word 文件。
                </p>
                <div class="ws-hero__actions">
                  <Button
                    variant="primary"
                    size="lg"
                    icon={<Plus size={17} />}
                    onClick={() => void handleNew()}
                  >
                    新建文档
                  </Button>
                  <Button
                    variant="secondary"
                    size="lg"
                    icon={<Upload size={16} />}
                    onClick={openFilePicker}
                  >
                    导入 Word
                  </Button>
                </div>
                <div class="ws-hero__meta">
                  <span>
                    <i class="dot" />
                    自动保存
                  </span>
                  <span>支持 .docx / .doc</span>
                  <span>导出 OOXML</span>
                </div>
              </div>

              <div class="ws-hero__aside">
                <Show
                  when={mostRecent()}
                  fallback={
                    <div class="continue-card continue-card--empty">
                      <Sparkles size={20} />
                      <strong>从第一页开始</strong>
                      <p>创建一份空白文档，或从模板库挑一个版式。</p>
                    </div>
                  }
                >
                  {doc => (
                    <button
                      type="button"
                      class="continue-card"
                      onClick={() => navigate(`/doc/${doc().id}`)}
                    >
                      <div class="continue-card__top">
                        <span class="continue-card__kicker">
                          <Clock3 size={12} /> 继续编辑
                        </span>
                        <span class="continue-card__time">{formatRelativeTime(doc().updatedAt)}</span>
                      </div>
                      <h2>{doc().title}</h2>
                      <p>{plainTextExcerpt(doc().html, 92) || "这一页还没有内容。"}</p>
                      <div class="continue-card__foot">
                        <span>
                          {countWords(stripHtml(doc().html)).toLocaleString("zh-CN")} 字 ·{" "}
                          {doc().page.size}
                        </span>
                        <span class="continue-card__arrow">
                          <ArrowRight size={16} />
                        </span>
                      </div>
                      <div class="continue-card__lines" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                        <span />
                      </div>
                    </button>
                  )}
                </Show>

                <div class="ws-metrics">
                  <div class="ws-metric">
                    <span class="ws-metric__icon">
                      <FileText size={15} />
                    </span>
                    <strong>{library.documents().length}</strong>
                    <span>份文档</span>
                  </div>
                  <div class="ws-metric">
                    <span class="ws-metric__icon">
                      <WandSparkles size={15} />
                    </span>
                    <strong>{totalWords().toLocaleString("zh-CN")}</strong>
                    <span>总字数</span>
                  </div>
                  <div class="ws-metric">
                    <span class="ws-metric__icon">
                      <Import size={15} />
                    </span>
                    <strong>
                      {library.documents().filter(doc => doc.source === "docx" || doc.source === "doc").length}
                    </strong>
                    <span>已导入</span>
                  </div>
                </div>
              </div>
            </section>

            <Show when={library.error()}>
              <div class="workspace-notice" data-tone="error">
                {library.error()}
                <Button variant="ghost" size="sm" onClick={() => void library.refresh()}>
                  重试
                </Button>
              </div>
            </Show>

            <section class="ws-section" id="documents">
              <header class="ws-section__head">
                <div>
                  <p class="ws-eyebrow">DOCUMENTS</p>
                  <h2>你的文档</h2>
                </div>
                <div class="ws-filters">
                  <For
                    each={[
                      { value: "all", label: "全部" },
                      { value: "recent", label: "最近 7 天" },
                      { value: "word", label: "Word 导入" },
                    ] as { value: Filter; label: string }[]}
                  >
                    {item => (
                      <button
                        type="button"
                        class="ws-filter"
                        data-active={filter() === item.value ? "true" : undefined}
                        onClick={() => setFilter(item.value)}
                      >
                        {item.label}
                      </button>
                    )}
                  </For>
                </div>
              </header>

              <Show
                when={!library.loading()}
                fallback={
                  <div class="doc-grid doc-grid--loading">
                    <div class="skeleton-card" />
                    <div class="skeleton-card" />
                    <div class="skeleton-card" />
                  </div>
                }
              >
                <Show
                  when={filteredDocuments().length > 0 || (!query() && filter() === "all")}
                  fallback={
                    <div class="workspace-empty">
                      <span class="workspace-empty__icon">
                        <SearchX size={22} />
                      </span>
                      <strong>没有找到匹配的文档</strong>
                      <p>试试另一个关键词，或清除筛选条件。</p>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setQuery("");
                          setFilter("all");
                        }}
                      >
                        清除筛选
                      </Button>
                    </div>
                  }
                >
                  <div class="doc-grid">
                    <Show when={!query() && filter() === "all"}>
                      <NewDocumentCard onClick={() => void handleNew()} />
                    </Show>
                    <For each={filteredDocuments()}>
                      {doc => (
                        <DocumentCard
                          doc={doc}
                          onOpen={() => navigate(`/doc/${doc.id}`)}
                          onRename={() => setRenameTarget(doc)}
                          onDuplicate={() => void handleDuplicate(doc)}
                          onDelete={() => setDeleteTarget(doc)}
                          onDownload={() => void handleDownload(doc)}
                        />
                      )}
                    </For>
                  </div>
                </Show>
              </Show>
            </section>

            <section class="ws-section ws-templates" id="templates">
              <header class="ws-section__head">
                <div>
                  <p class="ws-eyebrow">STARTING POINTS</p>
                  <h2>从一个好版式开始</h2>
                </div>
                <p class="ws-section__note">模板会创建为独立副本，不会影响原始模板。</p>
              </header>
              <div class="template-grid">
                <For each={DOCUMENT_TEMPLATES}>
                  {(template, index) => (
                    <TemplateCard
                      template={template}
                      index={index()}
                      onUse={() => void handleTemplate(template)}
                    />
                  )}
                </For>
              </div>
            </section>

            <footer class="workspace-foot">
              <span>Inkpage · 在线服务工作区</span>
              <span>
                文档保存在此浏览器 · <kbd>⌘K</kbd> 搜索 · <kbd>⌘S</kbd> 保存
              </span>
            </footer>
          </div>
        </div>
      </main>

      <input
        ref={fileInput}
        type="file"
        accept=".doc,.docx,.docm,.rtf"
        class="sr-only"
        onChange={event => {
          const file = event.currentTarget.files?.[0];
          if (file) void handleImport(file);
        }}
      />

      <Show when={dragActive()}>
        <div class="drop-overlay">
          <div class="drop-overlay__card">
            <span class="drop-overlay__icon">
              <Upload size={24} />
            </span>
            <strong>松开以导入 Word 文档</strong>
            <p>支持 .docx / .doc，最大 30 MB</p>
          </div>
        </div>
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

      <PromptDialog
        open={Boolean(renameTarget())}
        title="重命名文档"
        description="给这份文档一个更容易被找到的名字。"
        label="文档标题"
        initialValue={renameTarget()?.title || ""}
        onClose={() => setRenameTarget(null)}
        onSave={value => void handleRename(value)}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget())}
        title="删除这份文档？"
        description={`“${deleteTarget()?.title || ""}”将从工作区永久移除，此操作无法撤销。`}
        confirmLabel="删除文档"
        danger
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
};
