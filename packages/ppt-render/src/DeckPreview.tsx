import { Index, type Component } from "solid-js";
import type { DeckRecord } from "@inkpage/core";
import { getDeckTheme } from "@inkpage/core";
import { SlideSurface } from "./SlideSurface";

/** Scrollable, print-ready rendering of every slide in a deck. */
export const DeckPreview: Component<{ deck: DeckRecord; class?: string }> = props => {
  const theme = () => getDeckTheme(props.deck.themeId);

  return (
    <div class={`deck-preview ${props.class || ""}`}>
      <div class="deck-preview__slides">
        <Index each={props.deck.slides}>
          {(slide, index) => (
            <figure class="deck-preview__slide" data-slide-index={index + 1}>
              <SlideSurface
                slide={slide()}
                theme={theme()}
                size={props.deck.size}
                index={index}
                showNumber={props.deck.slideNumbers}
              />
              <figcaption class="deck-preview__label">
                {String(index + 1).padStart(2, "0")} / {String(props.deck.slides.length).padStart(2, "0")}
              </figcaption>
            </figure>
          )}
        </Index>
      </div>
    </div>
  );
};
