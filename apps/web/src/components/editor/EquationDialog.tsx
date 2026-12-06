import { For, Show, createEffect, createSignal, type Component } from "solid-js";
import { Sigma } from "lucide-solid";
import { Button, Modal, Segmented } from "@inkpage/ui";
import { EQUATION_PALETTE, renderEquation } from "@inkpage/core";

export interface EquationSubmit {
  latex: string;
  display: boolean;
}

export const EquationDialog: Component<{
  mode: "insert" | "edit";
  initialLatex: string;
  initialDisplay: boolean;
  onClose: () => void;
  onSubmit: (value: EquationSubmit) => void;
}> = props => {
  const [latex, setLatex] = createSignal(props.initialLatex || "");
  const [display, setDisplay] = createSignal<"inline" | "block">(
    props.initialDisplay ? "block" : "inline",
  );
  const [group, setGroup] = createSignal(EQUATION_PALETTE[0]?.key || "structure");
  const [previewState, setPreviewState] = createSignal<"ok" | "error" | "empty">("empty");

  let input: HTMLTextAreaElement | undefined;
  let preview: HTMLDivElement | undefined;

  createEffect(() => {
    const value = latex();
    const isBlock = display() === "block";
    if (!preview) return;
    renderEquation(preview, value, isBlock);
    setPreviewState((preview.dataset.state as "ok" | "error" | "empty") || "ok");
  });

  const activeGroup = () => EQUATION_PALETTE.find(item => item.key === group()) || EQUATION_PALETTE[0];

  function insertSnippet(snippet: string) {
    const field = input;
    const current = latex();
    if (!field) {
      setLatex(`${current}${snippet}`);
      return;
    }
    const start = field.selectionStart ?? current.length;
    const end = field.selectionEnd ?? start;
    const next = `${current.slice(0, start)}${snippet}${current.slice(end)}`;
    setLatex(next);
    // Put the caret inside the first pair of braces so typing can continue.
    const brace = snippet.indexOf("{");
    const caret = start + (brace >= 0 ? brace + 1 : snippet.length);
    window.requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(caret, caret);
    });
  }

  function submit() {
    const value = latex().trim();
    if (!value) return;
    props.onSubmit({ latex: value, display: display() === "block" });
  }

  return (
    <Modal
      open
      onClose={props.onClose}
      title={props.mode === "edit" ? "编辑公式" : "插入公式"}
      description="用 LaTeX 书写公式，导出时转换为 Word 原生公式（OMML）。"
      size="lg"
      footer={
        <>
          <span class="equation-dialog__spacer" />
          <Button variant="ghost" onClick={props.onClose}>
            取消
          </Button>
          <Button
            variant="primary"
            icon={<Sigma size={14} />}
            disabled={!latex().trim()}
            onClick={submit}
          >
            {props.mode === "edit" ? "更新公式" : "插入公式"}
          </Button>
        </>
      }
    >
      <div class="equation-dialog">
        <div class="equation-dialog__editor">
          <div class="equation-dialog__palette">
            <div class="equation-dialog__palette-tabs" role="tablist" aria-label="公式符号">
              <For each={EQUATION_PALETTE}>
                {entry => (
                  <button
                    type="button"
                    role="tab"
                    class="equation-dialog__palette-tab"
                    aria-selected={group() === entry.key}
                    data-active={group() === entry.key ? "true" : undefined}
                    onClick={() => setGroup(entry.key)}
                  >
                    {entry.label}
                  </button>
                )}
              </For>
            </div>
            <div class="equation-dialog__symbols">
              <For each={activeGroup()?.items || []}>
                {item => (
                  <button
                    type="button"
                    class="equation-dialog__symbol"
                    title={item.hint || item.latex}
                    aria-label={item.hint || item.latex}
                    onClick={() => insertSnippet(item.latex)}
                  >
                    {item.label}
                  </button>
                )}
              </For>
            </div>
          </div>

          <label class="equation-dialog__field">
            <span class="equation-dialog__field-label">LaTeX</span>
            <textarea
              ref={element => (input = element)}
              class="equation-dialog__input"
              data-autofocus
              rows={4}
              spellcheck={false}
              autocomplete="off"
              placeholder="例如 \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}"
              value={latex()}
              onInput={event => setLatex(event.currentTarget.value)}
              onKeyDown={event => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault();
                  submit();
                }
              }}
            />
          </label>

          <div class="equation-dialog__meta">
            <Segmented
              value={display()}
              label="公式位置"
              size="sm"
              options={[
                { label: "行内", value: "inline" },
                { label: "独立成行", value: "block" },
              ]}
              onChange={value => setDisplay(value === "block" ? "block" : "inline")}
            />
            <span class="equation-dialog__hint">
              <Show
                when={previewState() === "error"}
                fallback={<>支持 \frac、\sqrt、^、_、\sum、\int、\left( \right) 与希腊字母。</>}
              >
                <span class="equation-dialog__error">KaTeX 无法解析这段公式，请检查括号与命令。</span>
              </Show>
            </span>
          </div>
        </div>

        <div class="equation-dialog__preview" data-display={display()}>
          <span class="equation-dialog__preview-label">预览</span>
          <div class="equation-dialog__preview-body" ref={element => (preview = element)} />
        </div>
      </div>
    </Modal>
  );
};
