import { For, Index, Show, createEffect, type Component, type JSX } from "solid-js";
import type {
  DeckTheme,
  Slide,
  SlideElement,
  SlideSize,
  SlideVerticalAlign,
} from "@inkpage/core";
import { resolveTextStyle, resolveTone, slideBackground } from "@inkpage/core";
import { readEditableText, textToHtml } from "./text";

const PLACEHOLDERS: Record<string, string> = {
  title: "输入标题",
  subtitle: "输入副标题",
  body: "输入正文，回车换行",
  "body-alt": "输入第二栏内容",
  quote: "输入一句判断",
  caption: "输入注释",
  label: "输入小标题",
  number: "01",
  custom: "输入文字",
};

const VALIGNS: Record<SlideVerticalAlign, string> = {
  top: "flex-start",
  middle: "center",
  bottom: "flex-end",
};

function cqw(points: number, size: SlideSize) {
  return `${((points / size.width) * 100).toFixed(4)}cqw`;
}

export interface SlideSurfaceProps {
  slide: Slide;
  theme: DeckTheme;
  size: SlideSize;
  index?: number;
  showNumber?: boolean;
  editable?: boolean;
  onSelect?: (id: string) => void;
  onTextInput?: (id: string, text: string) => void;
  onTextBlur?: (id: string) => void;
  class?: string;
}

/**
 * The one renderer used by the editor, thumbnails, preview, print and the
 * presenter. Geometry and type sizes are relative to the slide, so every size
 * of the same deck is proportionally identical.
 */
export const SlideSurface: Component<SlideSurfaceProps> = props => {
  const background = () => slideBackground(props.slide.background, props.theme);
  const slideStyle = () =>
    ({
      "aspect-ratio": `${props.size.width} / ${props.size.height}`,
      background: background().css,
      "--ppt-ink": props.theme.ink,
      "--ppt-muted": props.theme.muted,
      "--ppt-accent": props.theme.accent,
      "--ppt-accent-soft": props.theme.accentSoft,
      "--ppt-panel": props.theme.panel,
    }) as JSX.CSSProperties;

  return (
    <div
      class={`ppt-slide ${props.class || ""}`}
      style={slideStyle()}
      data-editable={props.editable ? "true" : undefined}
      aria-label={props.index !== undefined ? `第 ${props.index + 1} 页幻灯片` : "幻灯片"}
    >
      <Index each={props.slide.elements}>
        {element => (
          <SlideElementView
            element={element()}
            theme={props.theme}
            size={props.size}
            editable={props.editable}
            onSelect={props.onSelect}
            onTextInput={props.onTextInput}
            onTextBlur={props.onTextBlur}
          />
        )}
      </Index>

      <Show when={props.showNumber && (props.index ?? 0) > 0}>
        <span
          class="ppt-slide__number"
          style={{ "font-size": cqw(9.5, props.size), color: props.theme.muted }}
        >
          {String((props.index ?? 0) + 1).padStart(2, "0")}
        </span>
      </Show>
    </div>
  );
};

const SlideElementView: Component<{
  element: SlideElement;
  theme: DeckTheme;
  size: SlideSize;
  editable?: boolean;
  onSelect?: (id: string) => void;
  onTextInput?: (id: string, text: string) => void;
  onTextBlur?: (id: string) => void;
}> = props => {
  const placement = (): JSX.CSSProperties => ({
    left: `${props.element.x}%`,
    top: `${props.element.y}%`,
    width: `${props.element.w}%`,
    height: `${props.element.h}%`,
    transform: props.element.rotation ? `rotate(${props.element.rotation}deg)` : undefined,
    opacity: props.element.opacity,
  });

  return (
    <div
      class={`ppt-el ppt-el--${props.element.kind}`}
      style={placement()}
      data-element-id={props.element.id}
      data-locked={props.element.locked ? "true" : undefined}
      onPointerDown={
        props.editable && !props.element.locked
          ? event => {
              event.stopPropagation();
              props.onSelect?.(props.element.id);
            }
          : undefined
      }
      onClick={event => event.stopPropagation()}
    >
      <Show when={props.element.kind === "text"} fallback={
        <Show when={props.element.kind === "image"} fallback={<ShapeView element={props.element} theme={props.theme} size={props.size} />}>
          <ImageView element={props.element} editable={props.editable} onSelect={props.onSelect} />
        </Show>
      }>
        <TextView
          element={props.element}
          theme={props.theme}
          size={props.size}
          editable={props.editable}
          onSelect={props.onSelect}
          onTextInput={props.onTextInput}
          onTextBlur={props.onTextBlur}
        />
      </Show>
    </div>
  );
};

const TextView: Component<{
  element: SlideElement;
  theme: DeckTheme;
  size: SlideSize;
  editable?: boolean;
  onSelect?: (id: string) => void;
  onTextInput?: (id: string, text: string) => void;
  onTextBlur?: (id: string) => void;
}> = props => {
  const style = () => resolveTextStyle(props.element, props.theme);
  const text = () => props.element.text || "";
  let node: HTMLDivElement | undefined;

  createEffect(() => {
    const value = text();
    if (!node) return;
    if (node.contains(document.activeElement)) return;
    const html = value ? textToHtml(value) : "";
    if (node.innerHTML !== html) node.innerHTML = html;
  });

  const textStyle = (): JSX.CSSProperties => {
    const resolved = style();
    return {
      "font-size": cqw(resolved.fontSize, props.size),
      "font-weight": resolved.fontWeight,
      "font-style": resolved.fontStyle,
      "text-decoration": resolved.textDecoration,
      color: resolved.color,
      "font-family": resolved.fontFamily,
      "text-align": resolved.textAlign,
      "line-height": String(resolved.lineHeight),
      "letter-spacing": `${resolved.letterSpacing}em`,
    };
  };

  const handleInput = (event: InputEvent & { currentTarget: HTMLDivElement }) => {
    if (!props.editable) return;
    props.onTextInput?.(props.element.id, readEditableText(event.currentTarget));
  };

  const handlePaste = (event: ClipboardEvent & { currentTarget: HTMLDivElement }) => {
    if (!props.editable) return;
    event.preventDefault();
    const plain = event.clipboardData?.getData("text/plain") ?? "";
    if (!plain) return;
    document.execCommand("insertText", false, plain);
  };

  return (
    <Show when={props.editable || text().trim().length > 0}>
      <div
        class="ppt-text"
        data-bullet={props.element.bullet ? "true" : undefined}
        style={{
          "justify-content": VALIGNS[style().verticalAlign],
          "text-align": style().textAlign,
        }}
        onPointerDown={event => {
          if (!props.editable || !node) return;
          const target = event.target as HTMLElement;
          if (target.closest(".ppt-text-inner")) return;
          event.preventDefault();
          node.focus();
          const range = document.createRange();
          range.selectNodeContents(node);
          range.collapse(false);
          const selection = window.getSelection();
          selection?.removeAllRanges();
          selection?.addRange(range);
        }}
      >
        <Show
          when={props.editable}
          fallback={
            <div class="ppt-text-inner" style={textStyle()}>
              <For each={text().split(/\r?\n/)}>
                {line => <p class="ppt-line">{line || <br />}</p>}
              </For>
            </div>
          }
        >
          <div
            ref={node}
            class="ppt-text-inner"
            style={textStyle()}
            contentEditable={true}
            spellcheck={false}
            data-placeholder={PLACEHOLDERS[props.element.role || "custom"] || "输入文字"}
            onInput={handleInput}
            onPaste={handlePaste}
            onFocus={() => props.onSelect?.(props.element.id)}
            onBlur={() => {
              // Chromium can leave extra empty blocks between paragraphs while
              // editing. Rebuild the DOM from the model so the canvas settles
              // back into the same shape as preview and export.
              if (node) {
                const canonical = text() ? textToHtml(text()) : "";
                if (node.innerHTML !== canonical) node.innerHTML = canonical;
              }
              props.onTextBlur?.(props.element.id);
            }}
          />
        </Show>
      </div>
    </Show>
  );
};

const ImageView: Component<{
  element: SlideElement;
  editable?: boolean;
  onSelect?: (id: string) => void;
}> = props => (
  <Show when={props.element.src}>
    <img
      class="ppt-image"
      src={props.element.src}
      alt={props.element.alt || "幻灯片图片"}
      style={{ "object-fit": props.element.fit === "contain" ? "contain" : "cover" }}
      draggable={false}
      onPointerDown={props.editable ? () => props.onSelect?.(props.element.id) : undefined}
    />
  </Show>
);

const ShapeView: Component<{
  element: SlideElement;
  theme: DeckTheme;
  size: SlideSize;
}> = props => {
  const fill = () => props.element.fill || resolveTone(props.element.tone, props.theme);
  const radius = () => {
    if (props.element.shape === "ellipse") return "50%";
    if (props.element.shape === "roundRect") return cqw(10, props.size);
    return undefined;
  };
  const style = (): JSX.CSSProperties => ({
    "background-color": fill(),
    "border-radius": radius(),
    "border": props.element.stroke
      ? `${borderWidth(props.element.strokeWidth, props.size)} solid ${props.element.stroke}`
      : undefined,
  });
  return <div class="ppt-shape" style={style()} data-shape={props.element.shape || "rect"} />;
};

function borderWidth(points: number | undefined, size: SlideSize) {
  return points ? cqw(points, size) : "0";
}
