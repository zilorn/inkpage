import {
  Show,
  createEffect,
  createMemo,
  createSignal,
  on,
  onCleanup,
  onMount,
  type Component,
} from "solid-js";
import { ChevronDown, ChevronUp, Search, X } from "lucide-solid";
import type { Editor } from "@tiptap/core";
import {
  SearchQuery,
  findNext,
  findPrev,
  getMatchHighlights,
  replaceAll,
  replaceNext,
  setSearchState,
} from "prosemirror-search";
import { Button, IconButton } from "../ui/Button";

export const FindReplacePanel: Component<{
  editor: Editor | undefined;
  initialReplace: boolean;
  revision: number;
  onRefresh: () => void;
  onClose: () => void;
}> = props => {
  const [query, setQuery] = createSignal("");
  const [replacement, setReplacement] = createSignal("");
  const [showReplace, setShowReplace] = createSignal(props.initialReplace);
  const [caseSensitive, setCaseSensitive] = createSignal(false);
  const [wholeWord, setWholeWord] = createSignal(false);
  const [regexp, setRegexp] = createSignal(false);
  const [tick, setTick] = createSignal(0);
  let input: HTMLInputElement | undefined;

  const searchQuery = () =>
    new SearchQuery({
      search: query(),
      replace: replacement(),
      caseSensitive: caseSensitive(),
      wholeWord: wholeWord(),
      regexp: regexp(),
    });

  function applyQuery() {
    const editor = props.editor;
    if (!editor) return;
    const tr = setSearchState(editor.state.tr, searchQuery(), {
      from: 0,
      to: editor.state.doc.content.size,
    });
    editor.view.dispatch(tr);
    setTick(value => value + 1);
  }

  createEffect(
    on([query, replacement, caseSensitive, wholeWord, regexp], () => {
      applyQuery();
    }),
  );

  const matches = createMemo(() => {
    props.revision;
    tick();
    const editor = props.editor;
    if (!editor || !query()) return 0;
    return getMatchHighlights(editor.state).find().length;
  });

  const invalidRegex = createMemo(() => regexp() && Boolean(query()) && !searchQuery().valid);

  function command(action: (state: Editor["state"], dispatch: (tr: Editor["state"]["tr"]) => void) => boolean) {
    const editor = props.editor;
    if (!editor) return;
    applyQuery();
    editor.commands.command(({ state, dispatch }) =>
      action(state, tr => dispatch?.(tr)),
    );
    setTick(value => value + 1);
    props.onRefresh();
  }

  function close() {
    const editor = props.editor;
    if (editor) {
      editor.view.dispatch(setSearchState(editor.state.tr, new SearchQuery({ search: "" })));
    }
    props.onClose();
  }

  onMount(() => {
    window.setTimeout(() => input?.focus(), 30);
  });

  onCleanup(() => {
    const editor = props.editor;
    if (editor) {
      editor.view.dispatch(setSearchState(editor.state.tr, new SearchQuery({ search: "" })));
    }
  });

  return (
    <div class="find-panel" role="dialog" aria-label="查找和替换">
      <header class="find-panel__head">
        <span>
          <Search size={14} />
          查找与替换
        </span>
        <IconButton label="关闭查找" size="sm" onClick={close}>
          <X size={14} />
        </IconButton>
      </header>

      <div class="find-panel__row">
        <div class="find-input-wrap">
          <input
            ref={input}
            class="find-input"
            placeholder="查找内容"
            value={query()}
            aria-label="查找内容"
            onInput={event => setQuery(event.currentTarget.value)}
            onKeyDown={event => {
              if (event.key === "Enter") {
                event.preventDefault();
                if (event.shiftKey) command((state, dispatch) => findPrev(state, dispatch));
                else command((state, dispatch) => findNext(state, dispatch));
              }
              if (event.key === "Escape") close();
            }}
          />
          <span class="find-count" data-invalid={invalidRegex() ? "true" : undefined}>
            {invalidRegex() ? "正则无效" : query() ? `${matches()} 个结果` : "输入以查找"}
          </span>
        </div>
        <IconButton
          label="上一个"
          size="sm"
          disabled={!query()}
          onClick={() => command((state, dispatch) => findPrev(state, dispatch))}
        >
          <ChevronUp size={14} />
        </IconButton>
        <IconButton
          label="下一个"
          size="sm"
          disabled={!query()}
          onClick={() => command((state, dispatch) => findNext(state, dispatch))}
        >
          <ChevronDown size={14} />
        </IconButton>
      </div>

      <div class="find-flags">
        <button
          type="button"
          class="find-flag"
          data-active={caseSensitive() ? "true" : undefined}
          onClick={() => setCaseSensitive(value => !value)}
          title="区分大小写"
        >
          Aa
        </button>
        <button
          type="button"
          class="find-flag"
          data-active={wholeWord() ? "true" : undefined}
          onClick={() => setWholeWord(value => !value)}
          title="全字匹配"
        >
          W
        </button>
        <button
          type="button"
          class="find-flag"
          data-active={regexp() ? "true" : undefined}
          onClick={() => setRegexp(value => !value)}
          title="正则表达式"
        >
          .*
        </button>
        <button
          type="button"
          class="find-toggle"
          onClick={() => setShowReplace(value => !value)}
        >
          {showReplace() ? "收起替换" : "显示替换"}
        </button>
      </div>

      <Show when={showReplace()}>
        <div class="find-panel__row find-panel__row--replace">
          <div class="find-input-wrap">
            <input
              class="find-input"
              placeholder="替换为…"
              value={replacement()}
              aria-label="替换内容"
              onInput={event => setReplacement(event.currentTarget.value)}
              onKeyDown={event => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  command((state, dispatch) => replaceNext(state, dispatch));
                }
                if (event.key === "Escape") close();
              }}
            />
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={!query()}
            onClick={() => command((state, dispatch) => replaceNext(state, dispatch))}
          >
            替换
          </Button>
          <Button
            variant="subtle"
            size="sm"
            disabled={!query()}
            onClick={() => command((state, dispatch) => replaceAll(state, dispatch))}
          >
            全部
          </Button>
        </div>
      </Show>

      <p class="find-hint">Enter 下一个 · Shift + Enter 上一个 · Esc 关闭</p>
    </div>
  );
};
