import { defineConfig } from "vite";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  build: {
    outDir: resolve(here, "dist/shared"),
    emptyOutDir: true,
    lib: {
      entry: {
        ingles: resolve(here, "shared/highlights-ingles.ts"),
        gym: resolve(here, "shared/highlights-gym.ts"),
      },
      formats: ["es"],
      fileName: (_format, name) => "highlights-" + name + ".js",
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: false,
        assetFileNames: "highlights.css",
      },
    },
  },
});
