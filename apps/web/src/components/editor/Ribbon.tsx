import { For, Match, Show, Switch, type Component } from "solid-js";
import type { Editor } from "@tiptap/core";
import {
  Eye,
  Home as HomeIcon,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-solid";
import type {
  EditorUiState,
} from "@inkpage/core";
import type { EditorStats } from "./StatusBar";
import type { PageSettings } from "@inkpage/core";
import type { TabId, ThemeMode, ViewMode } from "../../types";
import { pageLabel } from "@inkpage/core";
import { HomeRibbon } from "./ribbon/HomeRibbon";
import { InsertRibbon } from "./ribbon/InsertRibbon";
import { LayoutRibbon } from "./ribbon/LayoutRibbon";
import { ReviewRibbon } from "./ribbon/ReviewRibbon";
import { ViewRibbon } from "./ribbon/ViewRibbon";

const TABS: { id: TabId; label: string; icon: Component<{ size?: number }> }[] = [
  { id: "home", label: "开始", icon: HomeIcon },
  { id: "insert", label: "插入", icon: Plus },
  { id: "layout", label: "布局", icon: SlidersHorizontal },
  { id: "review", label: "审阅", icon: Search },
  { id: "view", label: "视图", icon: Eye },
];

export interface RibbonProps {
  editor: Editor | undefined;
  state: EditorUiState;
  page: PageSettings;
  tab: TabId;
  onTab: (tab: TabId) => void;
  stats: EditorStats;
  spellcheck: boolean;
  onToggleSpellcheck: () => void;
  onOpenFind: (replace?: boolean) => void;
  onOpenPageSetup: () => void;
  onRequestImage: () => void;
  onOpenLink: () => void;
  onRequestEquation: () => void;
  onOpenStats: () => void;
  onPageChange: (page: PageSettings) => void;
  viewMode: ViewMode;
  onViewMode: (mode: ViewMode) => void;
  zoom: number;
  onZoom: (zoom: number) => void;
  onFitWidth: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  focusMode: boolean;
  onToggleFocus: () => void;
}

export const Ribbon: Component<RibbonProps> = props => (
  <section class="ribbon" aria-label="格式工具栏">
    <div class="ribbon__tabs" role="tablist" aria-label="功能区">
      <For each={TABS}>
        {tab => {
          const Icon = tab.icon;
          return (
            <button
              type="button"
              role="tab"
              class="ribbon-tab"
              aria-selected={props.tab === tab.id}
              data-active={props.tab === tab.id ? "true" : undefined}
              onClick={() => props.onTab(tab.id)}
            >
              <Icon size={13} />
              {tab.label}
            </button>
          );
        }}
      </For>
      <div class="ribbon__spacer" />
      <span class="ribbon-page-chip">{pageLabel(props.page)}</span>
    </div>

    <div class="ribbon__body">
      <Show
        when={props.editor}
        fallback={<div class="ribbon__loading">正在准备编辑器…</div>}
      >
        {editor => (
          <Switch>
            <Match when={props.tab === "home"}>
              <HomeRibbon
                editor={editor()}
                state={props.state}
                onOpenFind={() => props.onOpenFind(false)}
              />
            </Match>
            <Match when={props.tab === "insert"}>
              <InsertRibbon
                editor={editor()}
                state={props.state}
                onRequestImage={props.onRequestImage}
                onOpenLink={props.onOpenLink}
                onRequestEquation={props.onRequestEquation}
              />
            </Match>
            <Match when={props.tab === "layout"}>
              <LayoutRibbon
                page={props.page}
                onPageChange={props.onPageChange}
                onOpenPageSetup={props.onOpenPageSetup}
              />
            </Match>
            <Match when={props.tab === "review"}>
              <ReviewRibbon
                stats={props.stats}
                spellcheck={props.spellcheck}
                onToggleSpellcheck={props.onToggleSpellcheck}
                onFind={() => props.onOpenFind(false)}
                onReplace={() => props.onOpenFind(true)}
                onOpenStats={props.onOpenStats}
                onPreview={() => props.onViewMode("preview")}
              />
            </Match>
            <Match when={props.tab === "view"}>
              <ViewRibbon
                viewMode={props.viewMode}
                onViewMode={props.onViewMode}
                zoom={props.zoom}
                onZoom={props.onZoom}
                onFitWidth={props.onFitWidth}
                theme={props.theme}
                onToggleTheme={props.onToggleTheme}
                focusMode={props.focusMode}
                onToggleFocus={props.onToggleFocus}
              />
            </Match>
          </Switch>
        )}
      </Show>
    </div>
  </section>
);
