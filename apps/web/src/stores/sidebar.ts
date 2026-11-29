import { createSignal } from "solid-js";

const STORAGE_KEY = "inkpage.sidebar.collapsed";

export const EXPANDED_RAIL_WIDTH = 252;
export const COLLAPSED_RAIL_WIDTH = 72;

function storedCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    // Storage can be blocked; an expanded rail is the safe default.
    return false;
  }
}

// The workspace is client-rendered, so reading the preference at module load
// avoids a first-paint flash of the expanded rail.
const [collapsed, setCollapsed] = createSignal(storedCollapsed());

export function setSidebarCollapsed(next: boolean) {
  setCollapsed(next);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
  } catch {
    // The preference is a progressive enhancement; failing to persist is harmless.
  }
}

export function toggleSidebar() {
  setSidebarCollapsed(!collapsed());
}

/** Width the rail occupies in normal flow; 0 while it is off-canvas. */
export function railWidth(windowWidth: number): number {
  if (windowWidth <= 1080) return 0;
  return collapsed() ? COLLAPSED_RAIL_WIDTH : EXPANDED_RAIL_WIDTH;
}

export { collapsed as sidebarCollapsed };
