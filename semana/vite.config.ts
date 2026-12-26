import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: here,
  plugins: [react()],
  base: "/amazonas-webs/semana/",
  build: {
    outDir: resolve(here, "../dist/semana"),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(here, "index.html"),
        favoritos: resolve(here, "favoritos.html"),
      },
    },
  },
  server: { fs: { allow: [resolve(here, "..")] } },
});
