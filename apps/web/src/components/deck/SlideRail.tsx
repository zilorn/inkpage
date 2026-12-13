import { For, Index, Show, type Component } from "solid-js";
import {
  ChevronDown,
  ChevronUp,
  Copy,
  LayoutTemplate,
  MoreHorizontal,
  Plus,
  Trash2,
} from "lucide-solid";
import type { DeckTheme, Slide, SlideLayoutId, SlideSize } from "@inkpage/core";
import { SLIDE_LAYOUTS, layoutName } from "@inkpage/core";
import { SlideThumbnail } from "@inkpage/ppt-render";
import { Button, IconButton, MenuItem, MenuSeparator, Popover } from "@inkpage/ui";

export interface SlideRailProps {
  slides: Slide[];
  theme: DeckTheme;
  size: SlideSize;
  slideNumbers: boolean;
  activeIndex: number;
  onSelect: (index: number) => void;
  onAdd: (layout: SlideLayoutId) => void;
  onDuplicate: (index: number) => void;
  onDelete: (index: number) => void;
  onMove: (from: number, to: number) => void;
}

export const SlideRail: Component<SlideRailProps> = props => (
  <aside class="deck-rail" aria-label="幻灯片列表">
    <div class="deck-rail__head">
      <span>页面</span>
      <span>{props.slides.length}</span>
    </div>

    <div class="deck-rail__list">
      <Index each={props.slides}>
        {(slide, index) => (
          <div
            class="deck-slide-item"
            data-active={props.activeIndex === index ? "true" : undefined}
          >
            <button
              type="button"
              class="deck-slide-item__select"
              onClick={() => props.onSelect(index)}
              aria-label={`第 ${index + 1} 页`}
              aria-current={props.activeIndex === index ? "true" : undefined}
            >
              <span class="deck-slide-item__num">{String(index + 1).padStart(2, "0")}</span>
              <SlideThumbnail
                slide={slide()}
                theme={props.theme}
                size={props.size}
                index={index}
                showNumber={props.slideNumbers}
              />
            </button>

            <div class="deck-slide-item__menu" onClick={event => event.stopPropagation()}>
              <Popover
                align="start"
                title="页面操作"
                trigger={() => (
                  <IconButton label="页面操作" size="sm">
                    <MoreHorizontal size={14} />
                  </IconButton>
                )}
              >
                {close => (
                  <>
                    <MenuItem
                      icon={<ChevronUp size={14} />}
                      label="上移"
                      disabled={index === 0}
                      onClick={() => {
                        close();
                        props.onMove(index, index - 1);
                      }}
                    />
                    <MenuItem
                      icon={<ChevronDown size={14} />}
                      label="下移"
                      disabled={index === props.slides.length - 1}
                      onClick={() => {
                        close();
                        props.onMove(index, index + 1);
                      }}
                    />
                    <MenuItem
                      icon={<Copy size={14} />}
                      label="复制此页"
                      onClick={() => {
                        close();
                        props.onDuplicate(index);
                      }}
                    />
                    <MenuSeparator />
                    <MenuItem
                      icon={<Trash2 size={14} />}
                      label="删除此页"
                      danger
                      disabled={props.slides.length <= 1}
                      onClick={() => {
                        close();
                        props.onDelete(index);
                      }}
                    />
                  </>
                )}
              </Popover>
            </div>
          </div>
        )}
      </Index>
    </div>

    <div class="deck-rail__foot">
      <Popover
        align="start"
        title="新建幻灯片"
        trigger={() => (
          <Button variant="secondary" size="sm" icon={<Plus size={14} />} class="deck-add-slide">
            新建幻灯片
          </Button>
        )}
      >
        {close => (
          <For each={SLIDE_LAYOUTS}>
            {layout => (
              <MenuItem
                icon={<LayoutTemplate size={14} />}
                label={layout.name}
                hint={layout.description}
                onClick={() => {
                  close();
                  props.onAdd(layout.id);
                }}
              />
            )}
          </For>
        )}
      </Popover>
      <p class="deck-rail__hint">版式：{layoutName(props.slides[props.activeIndex]?.layout || "blank")}</p>
    </div>
  </aside>
);
