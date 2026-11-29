import { Show, onCleanup, onMount, type Component } from "solid-js";
import { Menu, Plus, Search, Upload, X } from "lucide-solid";
import { Button, IconButton } from "../ui/Button";

export interface WorkspaceTopBarProps {
  query: string;
  onQuery: (value: string) => void;
  onMenu: () => void;
  onNew: () => void;
  onImport: () => void;
  importing?: boolean;
}

export const WorkspaceTopBar: Component<WorkspaceTopBarProps> = props => {
  let searchInput: HTMLInputElement | undefined;

  onMount(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInput?.focus();
        searchInput?.select();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    onCleanup(() => window.removeEventListener("keydown", onKeyDown));
  });

  return (
    <header class="workspace-topbar">
      <div class="workspace-topbar__left">
        <IconButton label="打开导航" class="workspace-menu" onClick={props.onMenu}>
          <Menu size={18} />
        </IconButton>
        <div class="workspace-breadcrumb">
          <span>个人空间</span>
          <i>/</i>
          <strong>工作区</strong>
        </div>
        <span class="workspace-live">
          <i />
          自动保存已开启
        </span>
      </div>

      <label class="workspace-search">
        <Search size={15} aria-hidden="true" />
        <input
          ref={searchInput}
          type="search"
          value={props.query}
          placeholder="搜索文档、内容或模板…"
          aria-label="搜索工作区"
          onInput={event => props.onQuery(event.currentTarget.value)}
          onKeyDown={event => {
            if (event.key === "Escape") {
              props.onQuery("");
              event.currentTarget.blur();
            }
          }}
        />
        <Show
          when={props.query}
          fallback={
            <span class="workspace-search__shortcut">
              <kbd>⌘</kbd>
              <kbd>K</kbd>
            </span>
          }
        >
          <button
            type="button"
            class="workspace-search__clear"
            aria-label="清除搜索"
            onClick={() => props.onQuery("")}
          >
            <X size={13} />
          </button>
        </Show>
      </label>

      <div class="workspace-topbar__right">
        <Button
          variant="ghost"
          size="sm"
          icon={<Upload size={14} />}
          onClick={props.onImport}
          loading={props.importing}
          class="workspace-import"
        >
          导入
        </Button>
        <Button
          variant="primary"
          size="sm"
          icon={<Plus size={15} />}
          onClick={props.onNew}
          class="workspace-new"
        >
          新建文档
        </Button>
        <div class="workspace-avatar" title="个人空间" aria-label="个人空间">
          <span>I</span>
        </div>
      </div>
    </header>
  );
};
