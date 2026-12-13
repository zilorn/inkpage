import { For, Show, type Component, type JSX } from "solid-js";
import type { DeckTheme, Slide, SlideElement, SlideSize } from "@inkpage/core";
import { clampElementGeometry } from "@inkpage/core";
import { SlideSurface } from "./SlideSurface";

type Corner = "nw" | "ne" | "sw" | "se";

export interface SlideCanvasProps {
  slide: Slide;
  theme: DeckTheme;
  size: SlideSize;
  index?: number;
  showNumber?: boolean;
  editable?: boolean;
  selectedId?: string | null;
  class?: string;
  onSelect?: (id: string | null) => void;
  onTextInput?: (id: string, text: string) => void;
  onTextBlur?: (id: string) => void;
  onElementChange?: (id: string, box: Pick<SlideElement, "x" | "y" | "w" | "h">) => void;
}

/**
 * Editable slide stage. Text is edited in place; selection, dragging and
 * resizing happen on a frame overlay so they never steal caret focus.
 */
export const SlideCanvas: Component<SlideCanvasProps> = props => {
  let canvas: HTMLDivElement | undefined;

  const selected = () =>
    props.slide.elements.find(element => element.id === props.selectedId && !element.locked);

  const frameStyle = (element: SlideElement): JSX.CSSProperties => ({
    left: `${element.x}%`,
    top: `${element.y}%`,
    width: `${element.w}%`,
    height: `${element.h}%`,
  });

  const beginDrag = (event: PointerEvent, mode: "move" | Corner) => {
    const element = selected();
    if (!element || !props.editable || !canvas) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = canvas.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    const start = { x: element.x, y: element.y, w: element.w, h: element.h };
    const id = element.id;

    const move = (moveEvent: PointerEvent) => {
      const dx = ((moveEvent.clientX - startX) / rect.width) * 100;
      const dy = ((moveEvent.clientY - startY) / rect.height) * 100;
      const next = { ...start };

      if (mode === "move") {
        next.x = clamp(start.x + dx, 0, 100 - start.w);
        next.y = clamp(start.y + dy, 0, 100 - start.h);
      } else {
        if (mode === "se") {
          next.w = clamp(start.w + dx, 3, 100 - start.x);
          next.h = clamp(start.h + dy, 3, 100 - start.y);
        } else if (mode === "sw") {
          next.w = clamp(start.w - dx, 3, 100);
          next.x = clamp(start.x + dx, 0, start.x + start.w - 3);
          next.h = clamp(start.h + dy, 3, 100 - start.y);
        } else if (mode === "ne") {
          next.w = clamp(start.w + dx, 3, 100 - start.x);
          next.h = clamp(start.h - dy, 3, 100);
          next.y = clamp(start.y + dy, 0, start.y + start.h - 3);
        } else if (mode === "nw") {
          next.w = clamp(start.w - dx, 3, 100);
          next.x = clamp(start.x + dx, 0, start.x + start.w - 3);
          next.h = clamp(start.h - dy, 3, 100);
          next.y = clamp(start.y + dy, 0, start.y + start.h - 3);
        }
      }

      const rounded = clampElementGeometry({
        ...element,
        x: Math.round(next.x * 10) / 10,
        y: Math.round(next.y * 10) / 10,
        w: Math.round(next.w * 10) / 10,
        h: Math.round(next.h * 10) / 10,
      });
      props.onElementChange?.(id, {
        x: rounded.x,
        y: rounded.y,
        w: rounded.w,
        h: rounded.h,
      });
    };

    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  return (
    <div
      ref={canvas}
      class={`ppt-canvas ${props.class || ""}`}
      onClick={() => props.onSelect?.(null)}
    >
      <SlideSurface
        slide={props.slide}
        theme={props.theme}
        size={props.size}
        index={props.index}
        showNumber={props.showNumber}
        editable={props.editable}
        onSelect={id => props.onSelect?.(id)}
        onTextInput={props.onTextInput}
        onTextBlur={props.onTextBlur}
      />

      <Show when={props.editable && selected()}>
        {element => (
          <div
            class="ppt-selection"
            style={frameStyle(element())}
            onClick={event => event.stopPropagation()}
          >
            <button
              type="button"
              class="ppt-selection__grip"
              title="拖动位置"
              aria-label="拖动元素"
              onPointerDown={event => beginDrag(event, "move")}
            />
            <For each={["nw", "ne", "sw", "se"] as Corner[]}>
              {corner => (
                <button
                  type="button"
                  class={`ppt-selection__handle ppt-selection__handle--${corner}`}
                  aria-label={`调整大小 ${corner}`}
                  onPointerDown={event => beginDrag(event, corner)}
                />
              )}
            </For>
          </div>
        )}
      </Show>
    </div>
  );
};

function clamp(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}
