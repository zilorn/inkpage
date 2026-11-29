import { For, Show, createEffect, createSignal, onMount, type Component } from "solid-js";
import { A } from "@solidjs/router";
import {
  ArrowUpRight,
  FileText,
  LayoutGrid,
  LayoutTemplate,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Sun,
  Upload,
  X,
  HardDrive,
  Sparkles,
} from "lucide-solid";
import type { DocRecord, ThemeMode } from "../../lib/types";
import { formatBytes, formatRelativeTime } from "../../lib/utils";
import { storageEstimate } from "../../lib/storage";
import { sidebarCollapsed, toggleSidebar } from "../../stores/sidebar";
import { IconButton } from "../ui/Button";

export interface AppRailProps {
  documents: DocRecord[];
  activeDocId?: string;
  activeNav: "workspace" | "templates" | "editor";
  theme: ThemeMode;
  onNew: () => void;
  onImport: () => void;
  onToggleTheme: () => void;
  onClose?: () => void;
}

export const AppRail: Component<AppRailProps> = props => {
  const [usage, setUsage] = createSignal(0);
  const [quota, setQuota] = createSignal(0);

  const refreshStorage = () => {
    void storageEstimate().then(estimate => {
      setUsage(estimate.usage);
      setQuota(estimate.quota);
    });
  };

  onMount(refreshStorage);
  createEffect(() => {
    props.documents.length;
    refreshStorage();
  });

  const percent = () => (quota() > 0 ? Math.min(100, (usage() / quota()) * 100) : 0);

  return (
    <aside class="app-rail">
      <div class="app-rail__top">
        <A href="/" class="brand" onClick={props.onClose} aria-label="Inkpage 工作区">
          <span class="brand__mark">
            <svg viewBox="0 0 32 32" width="31" height="31" aria-hidden="true">
              <rect x="1.5" y="1.5" width="29" height="29" rx="9" fill="currentColor" />
              <path
                d="M9.5 10.5h13M9.5 16h9.5M9.5 21.5h13"
                stroke="var(--accent-ink)"
                stroke-width="1.7"
                stroke-linecap="round"
              />
              <circle cx="23.1" cy="9.2" r="2.1" fill="var(--gold)" />
            </svg>
          </span>
          <span class="brand__text">
            <strong>inkpage</strong>
            <span>workspace</span>
          </span>
          <span class="brand__beta">BETA</span>
        </A>
        <div class="app-rail__top-actions">
          <IconButton
            label={sidebarCollapsed() ? "展开侧栏" : "收起侧栏"}
            class="app-rail__collapse"
            onClick={toggleSidebar}
          >
            <Show when={sidebarCollapsed()} fallback={<PanelLeftClose size={16} />}>
              <PanelLeftOpen size={16} />
            </Show>
          </IconButton>
          <Show when={props.onClose}>
            <IconButton label="关闭侧栏" class="app-rail__close" onClick={props.onClose}>
              <X size={17} />
            </IconButton>
          </Show>
        </div>
      </div>

      <div class="app-rail__actions">
        <button type="button" class="rail-new" onClick={props.onNew} title="新建文档">
          <span class="rail-new__icon">
            <Plus size={16} />
          </span>
          <span class="rail-label">新建文档</span>
          <span class="rail-new__hint rail-label">N</span>
        </button>
        <button type="button" class="rail-import" onClick={props.onImport} title="导入 Word">
          <Upload size={14} />
          <span class="rail-label">导入 Word</span>
        </button>
      </div>

      <nav class="rail-nav" aria-label="工作区导航">
        <A
          href="/"
          class="rail-nav__item"
          data-active={props.activeNav === "workspace" ? "true" : undefined}
          onClick={props.onClose}
          title="工作区"
        >
          <LayoutGrid size={15} />
          <span class="rail-label">工作区</span>
        </A>
        <a
          href="/#templates"
          class="rail-nav__item"
          data-active={props.activeNav === "templates" ? "true" : undefined}
          onClick={props.onClose}
          title="模板库"
        >
          <LayoutTemplate size={15} />
          <span class="rail-label">模板库</span>
          <span class="rail-nav__count rail-label">{3}</span>
        </a>
      </nav>

      <div class="rail-section">
        <div class="rail-section__head">
          <span>最近文档</span>
          <span class="rail-section__meta">{props.documents.length}</span>
        </div>
        <div class="rail-docs">
          <Show
            when={props.documents.length > 0}
            fallback={<p class="rail-empty">还没有文档。新建一页，或导入一份 Word。</p>}
          >
            <For each={props.documents.slice(0, 7)}>
              {doc => (
                <A
                  href={`/doc/${doc.id}`}
                  class="rail-doc"
                  data-active={props.activeDocId === doc.id ? "true" : undefined}
                  onClick={props.onClose}
                  title={doc.title}
                >
                  <span class="rail-doc__icon">
                    <FileText size={14} />
                  </span>
                  <span class="rail-doc__copy">
                    <strong>{doc.title}</strong>
                    <span>{formatRelativeTime(doc.updatedAt)}</span>
                  </span>
                  <Show when={props.activeDocId === doc.id}>
                    <span class="rail-doc__active" />
                  </Show>
                </A>
              )}
            </For>
          </Show>
        </div>
      </div>

      <div class="rail-grow" />

      <div class="rail-storage">
        <div class="rail-storage__head">
          <span>
            <HardDrive size={13} /> 本地工作区
          </span>
          <span>{formatBytes(usage())}</span>
        </div>
        <div class="rail-storage__bar" aria-hidden="true">
          <span style={{ width: `${Math.max(2, percent())}%` }} />
        </div>
        <p>自动保存 · 数据仅保存在此浏览器</p>
      </div>

      <div class="rail-footer">
        <button
          type="button"
          class="rail-theme"
          onClick={props.onToggleTheme}
          title={props.theme === "dark" ? "切换浅色" : "切换深色"}
        >
          <span class="rail-theme__icon">
            <Show when={props.theme === "dark"} fallback={<Sun size={15} />}>
              <Moon size={15} />
            </Show>
          </span>
          <span class="rail-label">{props.theme === "dark" ? "切换浅色" : "切换深色"}</span>
        </button>
        <div class="rail-profile">
          <span class="rail-profile__avatar">I</span>
          <span class="rail-profile__copy">
            <strong>个人空间</strong>
            <span>
              <Sparkles size={10} /> 在线服务工作区
            </span>
          </span>
          <ArrowUpRight size={13} class="rail-profile__arrow" />
        </div>
      </div>
    </aside>
  );
};
