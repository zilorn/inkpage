import { Show, createMemo, createSignal, onCleanup, onMount, type Component } from "solid-js";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, X } from "lucide-solid";
import type { DeckRecord } from "@inkpage/core";
import { getDeckTheme } from "@inkpage/core";
import { SlideSurface } from "./SlideSurface";

/**
 * Full-window presentation mode. Arrow keys, space and page keys navigate;
 * Escape closes. The stage keeps the deck's aspect ratio at any viewport.
 */
export const Presenter: Component<{
  deck: DeckRecord;
  startIndex?: number;
  onClose: () => void;
}> = props => {
  const total = () => props.deck.slides.length;
  const [index, setIndex] = createSignal(clampIndex(props.startIndex ?? 0));
  const [fullscreen, setFullscreen] = createSignal(Boolean(document.fullscreenElement));
  const theme = () => getDeckTheme(props.deck.themeId);
  const slide = createMemo(() => props.deck.slides[index()]);

  function clampIndex(value: number) {
    return Math.max(0, Math.min(value, props.deck.slides.length - 1));
  }

  function next() {
    setIndex(value => clampIndex(value + 1));
  }

  function previous() {
    setIndex(value => clampIndex(value - 1));
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      setFullscreen(Boolean(document.fullscreenElement));
    } catch {
      // Fullscreen can be blocked by the browser; the overlay still works.
    }
  }

  onMount(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (document.fullscreenElement) void document.exitFullscreen();
        else props.onClose();
        return;
      }
      if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(event.key)) {
        event.preventDefault();
        next();
      } else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(event.key)) {
        event.preventDefault();
        previous();
      } else if (event.key === "Home") {
        event.preventDefault();
        setIndex(0);
      } else if (event.key === "End") {
        event.preventDefault();
        setIndex(total() - 1);
      }
    };
    const onFullscreenChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    onCleanup(() => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    });
  });

  return (
    <div class="deck-presenter" role="dialog" aria-modal="true" aria-label="放映模式">
      <div
        class="deck-presenter__stage"
        onClick={event => {
          if (event.target === event.currentTarget) next();
        }}
      >
        <Show when={slide()}>
          {current => (
            <div
              class="deck-presenter__frame"
              style={{
                "aspect-ratio": `${props.deck.size.width} / ${props.deck.size.height}`,
                width: `min(94vw, calc(84vh * ${(props.deck.size.width / props.deck.size.height).toFixed(4)}))`,
              }}
            >
              <SlideSurface
                slide={current()}
                theme={theme()}
                size={props.deck.size}
                index={index()}
                showNumber={props.deck.slideNumbers}
              />
            </div>
          )}
        </Show>
      </div>

      <div class="deck-presenter__bar">
        <div class="deck-presenter__nav">
          <button type="button" onClick={previous} disabled={index() === 0} aria-label="上一页">
            <ChevronLeft size={18} />
          </button>
          <span>
            {index() + 1} / {total()}
          </span>
          <button type="button" onClick={next} disabled={index() === total() - 1} aria-label="下一页">
            <ChevronRight size={18} />
          </button>
        </div>
        <div class="deck-presenter__actions">
          <button type="button" onClick={() => void toggleFullscreen()} aria-label="切换全屏">
            <Show when={fullscreen()} fallback={<Maximize2 size={16} />}>
              <Minimize2 size={16} />
            </Show>
          </button>
          <button type="button" onClick={props.onClose} aria-label="退出放映">
            <X size={18} />
          </button>
        </div>
      </div>

      <div class="deck-presenter__hint">← → 翻页 · Esc 退出</div>
    </div>
  );
};
