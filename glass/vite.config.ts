import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { configureWisp, originAllowed } from "./server/wisp-config.mjs";

const isolation = {
  "cross-origin-opener-policy": "same-origin",
  "cross-origin-embedder-policy": "require-corp",
};

// The dev server needs the relay too, otherwise the proxied browser has no
// network in `npm run dev`. Only /wisp/ is touched, so HMR keeps its socket.
// No-Origin is allowed here for Node clients; a browser always sends one. Any
// Origin is allowed because a preview tunnel forwards the browser's public
// Origin while Host stays loopback, so the two can never be compared.
const wispDev = () => ({
  name: "glass-wisp-dev",
  configureServer(server: { httpServer?: import("node:http").Server | null }) {
    const http = server.httpServer;
    if (!http) return;
    const wisp = configureWisp({ allowLoopback: true, logLevel: "info" });
    const onUpgrade = (req: import("node:http").IncomingMessage, socket: import("node:net").Socket, head: Buffer) => {
      if (!req.url?.startsWith("/wisp/")) return;
      if (!originAllowed(req, { allowNoOrigin: true, allowAnyOrigin: true })) {
        socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");
        return;
      }
      wisp.routeRequest(req, socket, head);
    };
    http.prependListener("upgrade", onUpgrade);
    http.once("close", () => http.off("upgrade", onUpgrade));
  },
});

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), wispDev()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  optimizeDeps: { exclude: ["unkernel", "@sqlite.org/sqlite-wasm"] },
  server: { headers: isolation },
  preview: { headers: isolation },
  build: { target: "es2022" },
  worker: { format: "es" },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
} as never);
