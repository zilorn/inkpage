import { splitProps, type Component, type JSX } from "solid-js";
import { LoaderCircle } from "lucide-solid";

type Variant = "primary" | "secondary" | "ghost" | "subtle" | "danger";
type Size = "sm" | "md" | "lg";

export type ButtonProps = JSX.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: JSX.Element;
};

export const Button: Component<ButtonProps> = props => {
  const [local, rest] = splitProps(props, [
    "variant",
    "size",
    "loading",
    "icon",
    "class",
    "children",
    "disabled",
    "type",
  ]);
  const className = () =>
    `ui-btn ui-btn--${local.variant || "secondary"} ui-btn--${local.size || "md"} ${local.class || ""}`;
  const icon = local.icon;
  const label = local.children;

  return (
    <button
      {...rest}
      type={local.type || "button"}
      class={className()}
      disabled={local.disabled || local.loading}
      data-loading={local.loading ? "true" : undefined}
    >
      <LoaderCircle size={15} class="ui-spin ui-btn__spinner" aria-hidden="true" />
      <span class="ui-btn__icon" aria-hidden={icon ? undefined : "true"}>
        {icon}
      </span>
      <span class="ui-btn__label">{label}</span>
    </button>
  );
};

export const IconButton: Component<
  JSX.ButtonHTMLAttributes<HTMLButtonElement> & {
    label: string;
    active?: boolean;
    size?: "sm" | "md";
    variant?: "ghost" | "subtle" | "solid";
  }
> = props => {
  const [local, rest] = splitProps(props, [
    "label",
    "active",
    "size",
    "variant",
    "class",
    "children",
    "aria-label",
  ]);
  return (
    <button
      {...rest}
      type="button"
      class={`ui-icon-btn ui-icon-btn--${local.variant || "ghost"} ${
        local.size === "sm" ? "ui-icon-btn--sm" : ""
      } ${local.class || ""}`}
      aria-label={local["aria-label"] || local.label}
      title={local.label}
      aria-pressed={local.active}
      data-active={local.active ? "true" : undefined}
    >
      {local.children}
    </button>
  );
};

export const Spinner: Component<{ size?: number; label?: string }> = props => (
  <span class="ui-spinner" role="status" aria-label={props.label || "加载中"}>
    <LoaderCircle size={props.size || 18} class="ui-spin" aria-hidden="true" />
  </span>
);

export const Kbd: Component<{ children: JSX.Element }> = props => (
  <kbd class="ui-kbd">{props.children}</kbd>
);
