import { defineConfig } from "vite";
import { nitro } from "nitro/vite";

import { solidStart } from "@solidjs/start/config";

export default defineConfig({
  plugins: [solidStart({ ssr: false }), nitro()],
  optimizeDeps: {
    // docx-preview is imported dynamically by @inkpage/doc-render, so Vite's
    // initial scan can miss it and run a second optimizer pass. Pre-bundling it
    // with jszip keeps the CJS interop helpers consistent on a cold dev start.
    include: ["docx-preview", "jszip", "pptxgenjs"],
  },
});
