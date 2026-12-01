import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

const isolation = {
  "cross-origin-opener-policy": "same-origin",
  "cross-origin-embedder-policy": "require-corp",
};

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  optimizeDeps: { exclude: ["unkernel", "@sqlite.org/sqlite-wasm"] },
  server: { headers: isolation },
  preview: { headers: isolation },
  build: { target: "es2022" },
  worker: { format: "es" },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
} as never);
