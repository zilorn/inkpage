import { For, Show, splitProps, type Component, type JSX } from "solid-js";

export const Field: Component<{
  label: string;
  hint?: string;
  error?: string;
  children: JSX.Element;
  class?: string;
}> = props => (
  <label class={`ui-field ${props.class || ""}`}>
    <span class="ui-field__label">{props.label}</span>
    {props.children}
    <Show when={props.error}>
      <span class="ui-field__error">{props.error}</span>
    </Show>
    <Show when={!props.error && props.hint}>
      <span class="ui-field__hint">{props.hint}</span>
    </Show>
  </label>
);

export const TextField: Component<
  JSX.InputHTMLAttributes<HTMLInputElement> & {
    label: string;
    hint?: string;
    error?: string;
    fieldClass?: string;
  }
> = props => {
  const [local, rest] = splitProps(props, ["label", "hint", "error", "fieldClass", "class"]);
  return (
    <Field label={local.label} hint={local.hint} error={local.error} class={local.fieldClass}>
      <input {...rest} class={`ui-input ${local.class || ""}`} />
    </Field>
  );
};

export interface SelectOption {
  label: string;
  value: string;
  disabled?: boolean;
}

export const SelectField: Component<
  Omit<JSX.SelectHTMLAttributes<HTMLSelectElement>, "children"> & {
    label: string;
    options: SelectOption[];
    hint?: string;
    fieldClass?: string;
  }
> = props => {
  const [local, rest] = splitProps(props, ["label", "options", "hint", "fieldClass", "class"]);
  return (
    <Field label={local.label} hint={local.hint} class={local.fieldClass}>
      <span class="ui-select-wrap">
        <select {...rest} class={`ui-select ${local.class || ""}`}>
          <For each={local.options}>
            {option => (
              <option value={option.value} disabled={option.disabled}>
                {option.label}
              </option>
            )}
          </For>
        </select>
      </span>
    </Field>
  );
};

export const ToggleSwitch: Component<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}> = props => (
  <label class="ui-switch" data-disabled={props.disabled ? "true" : undefined}>
    <span class="ui-switch__copy">
      <span class="ui-switch__label">{props.label}</span>
      <Show when={props.description}>
        <span class="ui-switch__description">{props.description}</span>
      </Show>
    </span>
    <input
      type="checkbox"
      checked={props.checked}
      disabled={props.disabled}
      onChange={event => props.onChange(event.currentTarget.checked)}
    />
    <span class="ui-switch__track" aria-hidden="true">
      <span class="ui-switch__thumb" />
    </span>
  </label>
);

export const Segmented: Component<{
  value: string;
  options: { label: string; value: string; icon?: JSX.Element }[];
  onChange: (value: string) => void;
  label?: string;
  size?: "sm" | "md";
}> = props => (
  <div class="ui-segmented" role="group" aria-label={props.label} data-size={props.size || "md"}>
    <For each={props.options}>
      {option => (
        <button
          type="button"
          class="ui-segmented__item"
          data-active={option.value === props.value ? "true" : undefined}
          aria-pressed={option.value === props.value}
          onClick={() => props.onChange(option.value)}
        >
          <span class="ui-segmented__icon">{option.icon}</span>
          <span>{option.label}</span>
        </button>
      )}
    </For>
  </div>
);

export const FormGrid: Component<{ columns?: 2 | 3; children: JSX.Element }> = props => (
  <div class="ui-form-grid" data-columns={props.columns || 2}>
    {props.children}
  </div>
);
