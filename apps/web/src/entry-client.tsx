// @refresh reload
import { mount, StartClient } from "@solidjs/start/client";
import { initializeTheme } from "./stores/theme";

initializeTheme();

mount(() => <StartClient />, document.getElementById("app")!);
