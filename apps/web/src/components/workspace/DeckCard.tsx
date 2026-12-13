import { Show, type Component } from "solid-js";
import { Copy, Download, MoreHorizontal, PencilLine, Presentation, Trash2 } from "lucide-solid";
import type { DeckRecord } from "@inkpage/core";
import { formatRelativeTime, getDeckTheme } from "@inkpage/core";
import { SlideThumbnail } from "@inkpage/ppt-render";
import { IconButton, MenuItem, MenuSeparator, Popover } from "@inkpage/ui";

export interface DeckCardProps {
  deck: DeckRecord;
  onOpen: () => void;
  onRename: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onDownload: () => void;
}

export const DeckCard: Component<DeckCardProps> = props => {
  const theme = () => getDeckTheme(props.deck.themeId);
  const firstSlide = () => props.deck.slides[0];

  return (
    <article
      class="doc-card deck-card"
      role="link"
      tabIndex={0}
      aria-label={`打开演示 ${props.deck.title}`}
      onClick={props.onOpen}
      onKeyDown={event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          props.onOpen();
        }
      }}
    >
      <div class="deck-card__cover" style={{ background: theme().background }}>
        <Show
          when={firstSlide()}
          fallback={<div class="deck-card__empty">空白演示</div>}
        >
          {slide => (
            <SlideThumbnail
              slide={slide()}
              theme={theme()}
              size={props.deck.size}
              index={0}
              showNumber={false}
              class="deck-card__thumb"
            />
          )}
        </Show>
        <span class="deck-card__badge">
          <Presentation size={11} />
          {props.deck.slides.length} 页
        </span>
      </div>

      <div class="doc-card__meta">
        <span class="doc-card__type">
          <Presentation size={12} />
          演示文稿
        </span>
        <span class="doc-card__time">{formatRelativeTime(props.deck.updatedAt)}</span>
        <div class="doc-card__menu" onClick={event => event.stopPropagation()}>
          <Popover
            align="end"
            title="演示操作"
            trigger={() => (
              <IconButton label="演示操作" size="sm">
                <MoreHorizontal size={16} />
              </IconButton>
            )}
          >
            {close => (
              <>
                <MenuItem
                  icon={<PencilLine size={14} />}
                  label="重命名"
                  onClick={() => {
                    close();
                    props.onRename();
                  }}
                />
                <MenuItem
                  icon={<Copy size={14} />}
                  label="创建副本"
                  onClick={() => {
                    close();
                    props.onDuplicate();
                  }}
                />
                <MenuItem
                  icon={<Download size={14} />}
                  label="下载 .pptx"
                  onClick={() => {
                    close();
                    props.onDownload();
                  }}
                />
                <MenuSeparator />
                <MenuItem
                  icon={<Trash2 size={14} />}
                  label="删除演示"
                  danger
                  onClick={() => {
                    close();
                    props.onDelete();
                  }}
                />
              </>
            )}
          </Popover>
        </div>
      </div>
    </article>
  );
};

export const NewDeckCard: Component<{ onClick: () => void }> = props => (
  <button type="button" class="new-doc-card new-deck-card" onClick={props.onClick}>
    <span class="new-doc-card__plus">+</span>
    <strong>新建演示文稿</strong>
    <p>从一张 16:9 的标题页开始</p>
  </button>
);
