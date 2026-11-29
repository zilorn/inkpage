import { onMount } from "solid-js";
import { initializeTheme, setTheme, theme, toggleTheme } from "../stores/theme";

export function useTheme() {
  onMount(() => initializeTheme());
  return {
    theme,
    setTheme,
    toggleTheme,
  };
}
