import { For, Show, createSignal, type Component, type JSX } from "solid-js";
import { Check, Table2 } from "lucide-solid";
import { IconButton } from "../../ui/Button";
import { Popover } from "../../ui/Popover";
import { insertTable } from "../../../lib/editor-actions";
import type { Editor } from "@tiptap/core";

export const RibbonGroup: Component<{ label: string; children: JSX.Element; wide?: boolean }> = props => (
  <div class="ribbon-group" data-wide={props.wide ? "true" : undefined}>
    <div class="ribbon-group__body">{props.children}</div>
    <span class="ribbon-group__label">{props.label}</span>
  </div>
);

export const RibbonDivider: Component = () => <span class="ribbon-divider" />;

export const RibbonButton: Component<{
  label: string;
  icon: JSX.Element;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}> = props => (
  <IconButton
    label={props.label}
    active={props.active}
    disabled={props.disabled}
    onClick={props.onClick}
    class="ribbon-button"
  >
    {props.icon}
  </IconButton>
);

export const RibbonTextButton: Component<{
  label: string;
  icon?: JSX.Element;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}> = props => (
  <button
    type="button"
    class="ribbon-text-button"
    data-active={props.active ? "true" : undefined}
    disabled={props.disabled}
    onClick={props.onClick}
  >
    <span class="ribbon-text-button__icon">{props.icon}</span>
    <span class="ribbon-text-button__label">{props.label}</span>
  </button>
);

export const RibbonSelect: Component<{
  label: string;
  value: string;
  options: { label: string; value: string; disabled?: boolean }[];
  width?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}> = props => (
  <label class="ribbon-select" style={{ width: props.width || "120px" }}>
    <span class="sr-only">{props.label}</span>
    <select
      value={props.value}
      disabled={props.disabled}
      onChange={event => props.onChange(event.currentTarget.value)}
      aria-label={props.label}
      title={props.label}
    >
      <For each={props.options}>
        {option => (
          <option value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        )}
      </For>
    </select>
  </label>
);

export const ColorMenu: Component<{
  label: string;
  icon: JSX.Element;
  value?: string | null;
  colors: string[];
  fallback: string;
  onPick: (color: string) => void;
  onClear: () => void;
}> = props => {
  const [custom, setCustom] = createSignal(props.value || props.fallback);

  return (
    <Popover
      align="start"
      panelClass="color-panel"
      title={props.label}
      trigger={() => (
        <button type="button" class="ribbon-color" title={props.label} aria-label={props.label}>
          <span class="ribbon-color__icon">{props.icon}</span>
          <span
            class="ribbon-color__bar"
            style={{ background: props.value || props.fallback }}
            data-empty={props.value ? undefined : "true"}
          />
        </button>
      )}
    >
      {close => (
        <div class="color-picker">
          <div class="color-picker__grid">
            <For each={props.colors}>
              {color => (
                <button
                  type="button"
                  class="color-swatch"
                  style={{ background: color }}
                  aria-label={`颜色 ${color}`}
                  title={color}
                  onClick={() => {
                    props.onPick(color);
                    close();
                  }}
                >
                  <Show when={props.value?.toLowerCase() === color.toLowerCase()}>
                    <Check size={12} />
                  </Show>
                </button>
              )}
            </For>
          </div>
          <div class="color-picker__footer">
            <label class="color-custom">
              <input
                type="color"
                value={custom()}
                onInput={event => {
                  setCustom(event.currentTarget.value);
                  props.onPick(event.currentTarget.value);
                }}
              />
              自定义颜色
            </label>
            <button
              type="button"
              class="color-clear"
              onClick={() => {
                props.onClear();
                close();
              }}
            >
              清除
            </button>
          </div>
        </div>
      )}
    </Popover>
  );
};

export const TableGridPicker: Component<{ editor: Editor }> = props => {
  const [hover, setHover] = createSignal({ rows: 3, cols: 3 });

  return (
    <Popover
      align="start"
      panelClass="table-panel"
      title="插入表格"
      trigger={() => (
        <button type="button" class="ribbon-text-button" title="插入表格">
          <Table2 size={15} />
          <span>表格</span>
        </button>
      )}
    >
      {close => (
        <div class="table-picker">
          <div class="table-picker__head">
            插入 {hover().rows} × {hover().cols} 表格
          </div>
          <div class="table-picker__grid">
            <For each={Array.from({ length: 8 }, (_, index) => index)}>
              {row => (
                <div class="table-picker__row">
                  <For each={Array.from({ length: 8 }, (_, index) => index)}>
                    {col => (
                      <button
                        type="button"
                        class="table-picker__cell"
                        data-active={
                          row < hover().rows && col < hover().cols ? "true" : undefined
                        }
                        aria-label={`${row + 1} 行 ${col + 1} 列`}
                        onMouseEnter={() => setHover({ rows: row + 1, cols: col + 1 })}
                        onClick={() => {
                          insertTable(props.editor, hover().rows, hover().cols);
                          close();
                        }}
                      />
                    )}
                  </For>
                </div>
              )}
            </For>
          </div>
          <p class="table-picker__hint">带表头的表格 · 可随时增删行列</p>
        </div>
      )}
    </Popover>
  );
};
