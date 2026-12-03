import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createGlassServer } from "./app.mjs";
import { WISP_LIMITS } from "./wisp-config.mjs";

const dist = resolve(fileURLToPath(new URL("../dist/", import.meta.url)));
if (!existsSync(dist)) {
  console.error("glass: dist/ is missing; run `npm run build` first.");
  process.exit(1);
}

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "0.0.0.0";
const extraOrigins = (process.env.GLASS_WISP_ORIGINS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const configuredWispConnections = Number(process.env.GLASS_MAX_WISP_CONNECTIONS ?? "");
const wispConnections =
  Number.isInteger(configuredWispConnections) && configuredWispConnections > 0
    ? configuredWispConnections
    : WISP_LIMITS.wispConnections;

const { server, wispSockets } = createGlassServer({
  root: dist,
  allowLoopback: process.env.GLASS_WISP_ALLOW_LOOPBACK === "1",
  allowNoOrigin: process.env.GLASS_WISP_ALLOW_NO_ORIGIN === "1",
  allowAnyOrigin: process.env.GLASS_WISP_ALLOW_ANY === "1",
  extraOrigins,
  maxConnections: Number(process.env.GLASS_MAX_CONNECTIONS ?? 64),
  wispConnections,
  logLevel: process.env.GLASS_WISP_LOG ?? "warn",
});

server.listen(port, host, () => {
  const shown = host === "0.0.0.0" || host === "::" ? "localhost" : host;
  console.log(`glass: serving ${dist} on http://${shown}:${port} (wisp at /wisp/)`);
  console.log(`glass: ${server.maxConnections} connections, ${wispConnections} wisp sockets`);
});

let stopping = false;
function stop(signal) {
  if (stopping) return;
  stopping = true;
  console.log(`glass: ${signal}, closing`);
  for (const socket of wispSockets) socket.destroy();
  server.closeIdleConnections?.();
  server.close(() => process.exit(0));
  setTimeout(() => {
    server.closeAllConnections?.();
    process.exit(1);
  }, 5000).unref();
}

process.on("SIGINT", () => stop("SIGINT"));
process.on("SIGTERM", () => stop("SIGTERM"));
