import { Show, onMount, type Component } from "solid-js";
import { StickyNote, X } from "lucide-solid";
import type { Slide } from "@inkpage/core";
import { IconButton } from "@inkpage/ui";

export interface DeckNotesProps {
  slide: Slide | null;
  index: number;
  total: number;
  onInput: (text: string) => void;
  onClose: () => void;
}

/** Speaker notes editor for the active slide. */
export const DeckNotes: Component<DeckNotesProps> = props => {
  let input: HTMLTextAreaElement | undefined;

  onMount(() => {
    // The toolbar button keeps focus after opening the pane; move it into the
    // textarea so the user can start typing immediately.
    window.requestAnimationFrame(() => input?.focus());
  });

  return (
    <aside class="deck-notes" aria-label="演讲者备注">
      <header class="deck-notes__head">
        <span class="deck-notes__icon">
          <StickyNote size={14} />
        </span>
        <div class="deck-notes__copy">
          <strong>演讲者备注</strong>
          <p>
            第 {props.index + 1} / {props.total} 页 · 随演示自动保存
          </p>
        </div>
        <IconButton label="关闭备注" size="sm" onClick={props.onClose}>
          <X size={14} />
        </IconButton>
      </header>

      <Show
        when={props.slide}
        fallback={<p class="deck-notes__empty">选择一页幻灯片后写备注。</p>}
      >
        {slide => (
          <textarea
            ref={input}
            class="deck-notes__input"
            aria-label="当前页演讲者备注"
            value={slide().notes ?? ""}
            placeholder="写下这一页要讲的内容。备注不会出现在幻灯片上，但会随 .pptx 导出。"
            spellcheck={false}
            onInput={event => props.onInput(event.currentTarget.value)}
          />
        )}
      </Show>

      <footer class="deck-notes__foot">备注会保存到此浏览器，并写入导出的 PowerPoint 文件。</footer>
    </aside>
  );
};
