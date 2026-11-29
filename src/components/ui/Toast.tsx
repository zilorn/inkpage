import { For, Show, createSignal, type Component } from "solid-js";
import { CheckCircle2, CircleX, Info, TriangleAlert, X } from "lucide-solid";
import type { ToastMessage } from "../../lib/types";

const [toasts, setToasts] = createSignal<ToastMessage[]>([]);
let sequence = 0;

export function dismissToast(id: number) {
  setToasts(current => current.filter(item => item.id !== id));
}

function push(tone: ToastMessage["tone"], title: string, detail?: string) {
  const id = ++sequence;
  setToasts(current => [...current, { id, tone, title, detail }].slice(-4));
  window.setTimeout(() => dismissToast(id), 5200);
}

export const notify = {
  success: (title: string, detail?: string) => push("success", title, detail),
  error: (title: string, detail?: string) => push("error", title, detail),
  info: (title: string, detail?: string) => push("info", title, detail),
  warning: (title: string, detail?: string) => push("warning", title, detail),
};

export const ToastHost: Component = () => (
  <div class="toast-host" aria-live="polite" aria-atomic="false">
    <For each={toasts()}>
      {toast => {
        const icon = () => {
          switch (toast.tone) {
            case "success":
              return <CheckCircle2 size={17} />;
            case "error":
              return <CircleX size={17} />;
            case "warning":
              return <TriangleAlert size={17} />;
            default:
              return <Info size={17} />;
          }
        };
        return (
          <div class="toast" data-tone={toast.tone} role="status">
            <span class="toast__icon">{icon()}</span>
            <div class="toast__copy">
              <strong>{toast.title}</strong>
              <Show when={toast.detail}>
                <p>{toast.detail}</p>
              </Show>
            </div>
            <button
              type="button"
              class="toast__close"
              aria-label="关闭通知"
              onClick={() => dismissToast(toast.id)}
            >
              <X size={14} />
            </button>
            <span class="toast__progress" />
          </div>
        );
      }}
    </For>
  </div>
);
