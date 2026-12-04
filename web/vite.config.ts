import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Относительные пути к файлам: страница может жить под префиксом (<base href> от сервера).
  base: "./",
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    port: 5190,
    proxy: { "/api": { target: "http://127.0.0.1:8090", changeOrigin: true, ws: true } },
  },
  build: { outDir: "dist", emptyOutDir: false },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
