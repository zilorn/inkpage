import { For, Show, type Component } from "solid-js";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronDown,
  Circle,
  ImagePlus,
  Italic,
  LayoutTemplate,
  List,
  Minus,
  Palette,
  Plus,
  Square,
  SquareRoundCorner,
  StickyNote,
  Trash2,
  Type,
  Underline,
} from "lucide-solid";
import type { DeckTheme, SlideElement, SlideLayoutId, SlideShapeKind } from "@inkpage/core";
import {
  DECK_THEMES,
  SLIDE_LAYOUTS,
  layoutName,
  resolveTextStyle,
  resolveTone,
} from "@inkpage/core";
import { Button, IconButton, MenuItem, MenuLabel, MenuSeparator, Popover } from "@inkpage/ui";

const SHAPE_OPTIONS: { id: SlideShapeKind; label: string; hint: string }[] = [
  { id: "rect", label: "矩形", hint: "直角色块" },
  { id: "roundRect", label: "圆角矩形", hint: "柔和卡片" },
  { id: "ellipse", label: "椭圆", hint: "圆形 / 椭圆" },
  { id: "line", label: "线条", hint: "强调分隔线" },
];

function shapeIcon(shape: SlideShapeKind) {
  if (shape === "roundRect") return <SquareRoundCorner size={15} />;
  if (shape === "ellipse") return <Circle size={15} />;
  if (shape === "line") return <Minus size={15} />;
  return <Square size={15} />;
}

export interface DeckToolbarProps {
  selected: SlideElement | null;
  layout: SlideLayoutId;
  theme: DeckTheme;
  backgroundCustom: boolean;
  onLayout: (layout: SlideLayoutId) => void;
  onTheme: (themeId: string) => void;
  onFormat: (patch: Partial<SlideElement>) => void;
  onInsertImage: () => void;
  onInsertShape: (shape: SlideShapeKind) => void;
  onInsertText: () => void;
  onDelete: () => void;
  onResetBackground: () => void;
  onBackgroundColor: (color: string) => void;
  onBackgroundImage: () => void;
  notesOpen: boolean;
  onToggleNotes: () => void;
}

export const DeckToolbar: Component<DeckToolbarProps> = props => {
  const style = () => (props.selected ? resolveTextStyle(props.selected, props.theme) : null);
  const isText = () => props.selected?.kind === "text";
  const isShape = () => props.selected?.kind === "shape";
  const fontSize = () => style()?.fontSize ?? 19;
  const shapeFill = () => {
    const selected = props.selected;
    return (
      selected?.fill ||
      (selected?.shape === "line" ? selected.stroke : undefined) ||
      resolveTone(selected?.tone, props.theme) ||
      props.theme.accent
    );
  };
  const colors = () => [
    { label: "正文", value: props.theme.ink },
    { label: "次要", value: props.theme.muted },
    { label: "强调", value: props.theme.accent },
    { label: "浅色", value: "#FFFFFF" },
    { label: "深色", value: "#111111" },
  ];

  return (
    <div class="deck-toolbar" role="toolbar" aria-label="演示格式工具栏">
      <div class="deck-toolbar__group">
        <Popover
          title="版式"
          trigger={() => (
            <Button
              variant="ghost"
              size="sm"
              icon={<LayoutTemplate size={14} />}
              class="deck-toolbar__picker"
            >
              {layoutName(props.layout)}
              <ChevronDown size={11} />
            </Button>
          )}
        >
          {close => (
            <For each={SLIDE_LAYOUTS}>
              {layout => (
                <MenuItem
                  label={layout.name}
                  hint={layout.description}
                  onClick={() => {
                    close();
                    props.onLayout(layout.id);
                  }}
                />
              )}
            </For>
          )}
        </Popover>

        <Popover
          title="主题"
          trigger={() => (
            <Button
              variant="ghost"
              size="sm"
              icon={<Palette size={14} />}
              class="deck-toolbar__picker"
            >
              {props.theme.name}
              <ChevronDown size={11} />
            </Button>
          )}
        >
          {close => (
            <div class="deck-theme-menu">
              <For each={DECK_THEMES}>
                {theme => (
                  <button
                    type="button"
                    class="deck-theme-row"
                    data-active={theme.id === props.theme.id ? "true" : undefined}
                    onClick={() => {
                      close();
                      props.onTheme(theme.id);
                    }}
                  >
                    <span class="deck-theme-row__swatch" style={{ background: theme.background }}>
                      <i style={{ background: theme.accent }} />
                    </span>
                    <span class="deck-theme-row__copy">
                      <strong>{theme.name}</strong>
                      <span>{theme.description}</span>
                    </span>
                  </button>
                )}
              </For>
            </div>
          )}
        </Popover>
      </div>

      <Show when={isText() && props.selected}>
        <span class="deck-toolbar__divider" />
        <div class="deck-toolbar__group deck-toolbar__group--text">
          <div class="deck-font-size">
            <button
              type="button"
              aria-label="减小字号"
              onClick={() => props.onFormat({ fontSize: clampSize(fontSize() - 2) })}
            >
              <Minus size={13} />
            </button>
            <span>{Math.round(fontSize())}</span>
            <button
              type="button"
              aria-label="增大字号"
              onClick={() => props.onFormat({ fontSize: clampSize(fontSize() + 2) })}
            >
              <Plus size={13} />
            </button>
          </div>

          <div class="deck-toggle-group" role="group" aria-label="文字样式">
            <button
              type="button"
              data-active={style()!.fontWeight >= 600 ? "true" : undefined}
              aria-label="加粗"
              onClick={() => props.onFormat({ bold: !(props.selected!.bold ?? style()!.fontWeight >= 600) })}
            >
              <Bold size={15} />
            </button>
            <button
              type="button"
              data-active={style()!.fontStyle === "italic" ? "true" : undefined}
              aria-label="斜体"
              onClick={() => props.onFormat({ italic: !props.selected!.italic })}
            >
              <Italic size={15} />
            </button>
            <button
              type="button"
              data-active={style()!.textDecoration === "underline" ? "true" : undefined}
              aria-label="下划线"
              onClick={() => props.onFormat({ underline: !props.selected!.underline })}
            >
              <Underline size={15} />
            </button>
          </div>

          <div class="deck-toggle-group" role="group" aria-label="对齐">
            <button
              type="button"
              data-active={style()!.textAlign === "left" ? "true" : undefined}
              aria-label="左对齐"
              onClick={() => props.onFormat({ align: "left" })}
            >
              <AlignLeft size={15} />
            </button>
            <button
              type="button"
              data-active={style()!.textAlign === "center" ? "true" : undefined}
              aria-label="居中"
              onClick={() => props.onFormat({ align: "center" })}
            >
              <AlignCenter size={15} />
            </button>
            <button
              type="button"
              data-active={style()!.textAlign === "right" ? "true" : undefined}
              aria-label="右对齐"
              onClick={() => props.onFormat({ align: "right" })}
            >
              <AlignRight size={15} />
            </button>
          </div>

          <button
            type="button"
            class="deck-toggle"
            data-active={style()!.bullet ? "true" : undefined}
            aria-label="项目符号"
            onClick={() => props.onFormat({ bullet: !style()!.bullet })}
          >
            <List size={15} />
          </button>

          <Popover
            title="文字颜色"
            trigger={() => (
              <IconButton label="文字颜色" size="sm">
                <span class="deck-color-dot" style={{ background: style()!.color }} />
              </IconButton>
            )}
          >
            {close => (
              <div class="deck-color-grid">
                <For each={colors()}>
                  {color => (
                    <button
                      type="button"
                      class="deck-color-swatch"
                      title={color.label}
                      aria-label={color.label}
                      style={{ background: color.value }}
                      onClick={() => {
                        close();
                        props.onFormat({ color: color.value });
                      }}
                    />
                  )}
                </For>
              </div>
            )}
          </Popover>
        </div>
      </Show>

      <Show when={isShape() && props.selected}>
        <span class="deck-toolbar__divider" />
        <div class="deck-toolbar__group">
          <Popover
            title={props.selected?.shape === "line" ? "线条颜色" : "形状填充"}
            trigger={() => (
              <button type="button" class="ui-btn ui-btn--ghost ui-btn--sm deck-toolbar__picker">
                <span class="ui-btn__icon">
                  <span class="deck-color-dot" style={{ background: shapeFill() }} />
                </span>
                <span class="ui-btn__label">
                  {props.selected?.shape === "line" ? "线条" : "填充"}
                </span>
                <ChevronDown size={11} />
              </button>
            )}
          >
            {close => (
              <>
                <MenuItem
                  label="恢复主题强调色"
                  icon={<span class="deck-color-dot" style={{ background: props.theme.accent }} />}
                  onClick={() => {
                    close();
                    props.onFormat({
                      fill: undefined,
                      tone: "accent",
                      ...(props.selected?.shape === "line" ? { stroke: undefined } : {}),
                    });
                  }}
                />
                <MenuSeparator />
                <div class="deck-color-grid">
                  <For each={colors()}>
                    {color => (
                      <button
                        type="button"
                        class="deck-color-swatch"
                        title={color.label}
                        aria-label={color.label}
                        style={{ background: color.value }}
                        onClick={() => {
                          close();
                          props.onFormat({
                            fill: color.value,
                            ...(props.selected?.shape === "line" ? { stroke: undefined } : {}),
                          });
                        }}
                      />
                    )}
                  </For>
                </div>
              </>
            )}
          </Popover>
        </div>
      </Show>

      <span class="deck-toolbar__spacer" />

      <div class="deck-toolbar__group">
        <Show when={props.backgroundCustom}>
          <Button variant="ghost" size="sm" onClick={props.onResetBackground}>
            恢复主题背景
          </Button>
        </Show>
        <Button variant="ghost" size="sm" icon={<ImagePlus size={14} />} onClick={props.onInsertImage}>
          图片
        </Button>
        <Popover
          title="插入形状"
          trigger={() => (
            <Button
              variant="ghost"
              size="sm"
              icon={<Square size={14} />}
              class="deck-toolbar__picker"
            >
              形状
              <ChevronDown size={11} />
            </Button>
          )}
        >
          {close => (
            <>
              <MenuLabel>插入形状</MenuLabel>
              <For each={SHAPE_OPTIONS}>
                {option => (
                  <MenuItem
                    icon={shapeIcon(option.id)}
                    label={option.label}
                    hint={option.hint}
                    onClick={() => {
                      close();
                      props.onInsertShape(option.id);
                    }}
                  />
                )}
              </For>
            </>
          )}
        </Popover>
        <Button variant="ghost" size="sm" icon={<Type size={14} />} onClick={props.onInsertText}>
          文本框
        </Button>
        <Show when={props.selected}>
          <Button variant="ghost" size="sm" icon={<Trash2 size={14} />} onClick={props.onDelete}>
            删除元素
          </Button>
        </Show>
        <Button
          variant={props.notesOpen ? "secondary" : "ghost"}
          size="sm"
          icon={<StickyNote size={14} />}
          onClick={props.onToggleNotes}
          aria-pressed={props.notesOpen}
        >
          备注
        </Button>
        <Popover
          title="页面背景"
          trigger={() => (
            <Button variant="ghost" size="sm" icon={<Palette size={14} />}>
              背景
            </Button>
          )}
        >
          {close => (
            <>
              <MenuItem
                label="恢复主题背景"
                onClick={() => {
                  close();
                  props.onResetBackground();
                }}
              />
              <MenuSeparator />
              <MenuItem
                label="图片背景…"
                hint="PNG / JPEG"
                icon={<ImagePlus size={15} />}
                onClick={() => {
                  close();
                  props.onBackgroundImage();
                }}
              />
              <MenuSeparator />
              <MenuLabel>纯色背景</MenuLabel>
              <For each={colors()}>
                {color => (
                  <MenuItem
                    label={color.label}
                    icon={<span class="deck-color-dot" style={{ background: color.value }} />}
                    onClick={() => {
                      close();
                      props.onBackgroundColor(color.value);
                    }}
                  />
                )}
              </For>
            </>
          )}
        </Popover>
      </div>
    </div>
  );
};

function clampSize(value: number) {
  return Math.min(140, Math.max(9, Math.round(value)));
}
