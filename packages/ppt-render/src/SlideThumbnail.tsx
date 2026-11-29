import type { Component } from "solid-js";
import type { DeckTheme, Slide, SlideSize } from "@inkpage/core";
import { SlideSurface } from "./SlideSurface";

/** Static, non-interactive slide used by the slide rail and deck cards. */
export const SlideThumbnail: Component<{
  slide: Slide;
  theme: DeckTheme;
  size: SlideSize;
  index?: number;
  showNumber?: boolean;
  class?: string;
}> = props => (
  <div class={`ppt-thumb ${props.class || ""}`} aria-hidden="true">
    <SlideSurface
      slide={props.slide}
      theme={props.theme}
      size={props.size}
      index={props.index}
      showNumber={props.showNumber}
    />
  </div>
);
