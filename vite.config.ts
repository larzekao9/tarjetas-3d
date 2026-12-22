import { defineConfig } from "vite";

export default defineConfig({
  build: { target: "es2022", chunkSizeWarningLimit: 900, rollupOptions: { input: { index: "index.html", editor: "editor.html", ver: "ver.html", acceso: "acceso.html" } } },
});
