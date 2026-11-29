import { onCleanup, onMount } from "solid-js";

export interface EditorHotkeys {
  save: () => void;
  download: () => void;
  print: () => void;
  find: () => void;
  replace: () => void;
  togglePreview: () => void;
  escape: () => void;
}

export function useEditorHotkeys(getHandlers: () => EditorHotkeys) {
  onMount(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const handlers = getHandlers();
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();

      if (event.key === "Escape") {
        handlers.escape();
        return;
      }
      if (!mod) return;

      if (key === "s" && event.shiftKey) {
        event.preventDefault();
        handlers.download();
        return;
      }
      if (key === "s") {
        event.preventDefault();
        handlers.save();
        return;
      }
      if (key === "p") {
        event.preventDefault();
        handlers.print();
        return;
      }
      if (key === "f" && !event.shiftKey) {
        event.preventDefault();
        handlers.find();
        return;
      }
      if (key === "h") {
        event.preventDefault();
        handlers.replace();
        return;
      }
      if (key === "e" && event.shiftKey) {
        event.preventDefault();
        handlers.togglePreview();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    onCleanup(() => window.removeEventListener("keydown", onKeyDown));
  });
}
