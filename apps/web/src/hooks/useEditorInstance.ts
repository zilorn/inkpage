import { createMemo, createSignal, onCleanup } from "solid-js";
import type { Editor } from "@tiptap/core";
import { createInkEditor } from "@inkpage/core";
import { countWords } from "@inkpage/core";

export function useEditorInstance(options: {
  initialHtml: () => string;
  onUpdate: (editor: Editor) => void;
}) {
  const [editor, setEditor] = createSignal<Editor>();
  const [revision, setRevision] = createSignal(0);
  const [spellcheck, setSpellcheckSignal] = createSignal(true);
  let mounted = false;

  function mount(element: HTMLElement) {
    if (mounted) return;
    mounted = true;
    const instance = createInkEditor({
      element,
      content: options.initialHtml() || "<p></p>",
      onUpdate: () => {
        setRevision(value => value + 1);
        options.onUpdate(instance);
      },
      onSelectionUpdate: () => setRevision(value => value + 1),
    });
    instance.view.dom.setAttribute("spellcheck", "true");
    setEditor(instance);
    setRevision(value => value + 1);
  }

  onCleanup(() => {
    editor()?.destroy();
    setEditor(undefined);
  });

  const stats = createMemo(() => {
    revision();
    const instance = editor();
    if (!instance) {
      return { words: 0, characters: 0, charactersNoSpaces: 0, paragraphs: 0, readingMinutes: 1 };
    }
    const text = instance.getText();
    const characters = text.length;
    const charactersNoSpaces = text.replace(/\s/g, "").length;
    const words = countWords(text);
    return {
      words,
      characters,
      charactersNoSpaces,
      paragraphs: instance.state.doc.childCount,
      readingMinutes: Math.max(1, Math.ceil(words / 300)),
    };
  });

  function setSpellcheck(enabled: boolean) {
    setSpellcheckSignal(enabled);
    editor()?.view.dom.setAttribute("spellcheck", enabled ? "true" : "false");
  }

  function focus() {
    editor()?.commands.focus();
  }

  return {
    editor,
    revision,
    stats,
    spellcheck,
    setSpellcheck,
    focus,
    mount,
    refresh: () => setRevision(value => value + 1),
  };
}
