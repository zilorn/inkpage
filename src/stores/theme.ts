import { createSignal } from "solid-js";
import type { ThemeMode } from "../lib/types";

const STORAGE_KEY = "inkpage.theme";
const [theme, setThemeSignal] = createSignal<ThemeMode>("light");
let initialized = false;

function preferredTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Storage might be blocked in private contexts.
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(next: ThemeMode) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = next;
  document.documentElement.style.colorScheme = next;
}

export function initializeTheme() {
  if (initialized) return;
  initialized = true;
  const next = preferredTheme();
  setThemeSignal(next);
  applyTheme(next);
}

export function setTheme(next: ThemeMode) {
  setThemeSignal(next);
  applyTheme(next);
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Theme is a progressive enhancement; failing to persist is harmless.
  }
}

export function toggleTheme() {
  setTheme(theme() === "light" ? "dark" : "light");
}

export { theme };
