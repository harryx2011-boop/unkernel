import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { configureWisp, originAllowed, WISP_LIMITS } from "./wisp-config.mjs";

const DEFAULT_ROOT = fileURLToPath(new URL("../dist/", import.meta.url));

const TYPES = new Map(
  Object.entries({
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".map": "application/json; charset=utf-8",
    ".wasm": "application/wasm",
    ".gz": "application/gzip",
    ".erofs": "application/octet-stream",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2",
    ".txt": "text/plain; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
  }),
);

const ISOLATION = {
  "cross-origin-opener-policy": "same-origin",
  "cross-origin-embedder-policy": "require-corp",
  "cross-origin-resource-policy": "same-origin",
  "x-content-type-options": "nosniff",
  "referrer-policy": "same-origin",
};

const noStore = { "cache-control": "no-store" };

const STATUS_TEXT = { 400: "Bad Request", 403: "Forbidden", 416: "Range Not Satisfiable", 503: "Service Unavailable" };

function send(res, status, headers, body = "") {
  res.writeHead(status, {
    ...ISOLATION,
    // Without a length Node falls back to chunked encoding, which allocates a
    // chunk header per write for a body that is already in memory.
    "content-length": String(Buffer.byteLength(body)),
    ...headers,
  });
  res.end(body);
}

function rejectUpgrade(socket, status = 403) {
  if (socket.destroyed) return;
  const text = STATUS_TEXT[status] ?? "Error";
  // A peer that never reads the rejection would otherwise hold the socket and
  // its buffers until the OS gives up. The error listener keeps a write to an
  // already-closed peer from surfacing as an uncaught exception.
  socket.on("error", () => {});
  socket.setTimeout(2000, () => socket.destroy());
  socket.end(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
}

/**
 * One `bytes=` range, the form unkernel uses to read the distro image. A
 * missing or malformed header returns null (the whole file, as HTTP allows);
 * a well-formed range that cannot be met returns "invalid" for a 416.
 */
function parseRange(header, size) {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) return null;
  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return "invalid";

  let start;
  let end;
  if (!rawStart) {
    const suffix = Number(rawEnd);
    if (!Number.isSafeInteger(suffix) || suffix < 1) return "invalid";
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(rawStart);
    end = rawEnd ? Number(rawEnd) : size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end) return "invalid";
    if (end >= size) end = size - 1;
    if (start >= size) return "invalid";
  }
  return { start, end };
}

function cacheControl(pathname) {
  if (pathname.startsWith("/assets/")) return "public, max-age=31536000, immutable";
  if (pathname.startsWith("/proxy/")) return "public, max-age=86400";
  if (pathname === "/index.html" || pathname === "/coi-sw.js" || pathname === "/sw.js") return "no-cache";
  return "public, max-age=3600";
}

export function createGlassServer({
  root = DEFAULT_ROOT,
  allowLoopback = false,
  allowNoOrigin = false,
  allowAnyOrigin = false,
  extraOrigins = [],
  maxConnections = 64,
  wispConnections = WISP_LIMITS.wispConnections,
  socketBufferBytes = WISP_LIMITS.socketBufferBytes,
  logLevel = "warn",
} = {}) {
  const rootDir = resolve(root);
  const rootPrefix = rootDir.endsWith(sep) ? rootDir : `${rootDir}${sep}`;
  const wispSockets = new Set();
  const stats = { openReads: 0 };
  const relay = configureWisp({ allowLoopback, logLevel });

  const server = createServer(async (req, res) => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD") {
        send(res, 405, { ...noStore, allow: "GET, HEAD" });
        return;
      }

      const url = new URL(req.url ?? "/", "http://glass.invalid");
      if (url.pathname === "/healthz") {
        const memory = process.memoryUsage();
        send(
          res,
          200,
          { ...noStore, "content-type": "application/json; charset=utf-8" },
          JSON.stringify({
            ok: true,
            uptime: Math.round(process.uptime()),
            rss: memory.rss,
            heapUsed: memory.heapUsed,
            heapTotal: memory.heapTotal,
            external: memory.external,
            openReads: stats.openReads,
            wispConnections: wispSockets.size,
            wispConnectionLimit: wispConnections,
            wispLimits: WISP_LIMITS,
          }),
        );
        return;
      }

      let pathname;
      try {
        pathname = decodeURIComponent(url.pathname);
      } catch {
        send(res, 400, noStore);
        return;
      }
      if (pathname.includes("\0")) {
        send(res, 400, noStore);
        return;
      }

      const want = pathname === "/" ? "/index.html" : pathname;
      let file = resolve(rootDir, `.${want}`);
      if (file !== rootDir && !file.startsWith(rootPrefix)) {
        send(res, 403, noStore);
        return;
      }

      let info = await stat(file).catch(() => null);
      if (info?.isDirectory()) {
        file = join(file, "index.html");
        info = await stat(file).catch(() => null);
      }

      // No client-side routes, but an unknown extensionless path still gets the
      // shell. A missing asset stays a 404 so a broken build is visible.
      if (!info?.isFile() && !extname(pathname)) {
        file = join(rootDir, "index.html");
        info = await stat(file).catch(() => null);
      }
      if (!info?.isFile()) {
        send(res, 404, noStore);
        return;
      }

      // unkernel reads the distro image by random access and refuses a host
      // that answers a Range request with the whole file, so 206 is what boots
      // the terminal, not an optimisation.
      const range = info.size > 0 ? parseRange(req.headers.range, info.size) : null;
      if (range === "invalid") {
        res.writeHead(416, {
          ...ISOLATION,
          ...noStore,
          "accept-ranges": "bytes",
          "content-range": `bytes */${info.size}`,
          "content-length": "0",
        });
        res.end();
        return;
      }

      const start = range ? range.start : 0;
      const end = range ? range.end : info.size - 1;
      res.writeHead(range ? 206 : 200, {
        ...ISOLATION,
        "content-type": TYPES.get(extname(file).toLowerCase()) ?? "application/octet-stream",
        "content-length": String(range ? end - start + 1 : info.size),
        "accept-ranges": "bytes",
        ...(range ? { "content-range": `bytes ${start}-${end}/${info.size}` } : {}),
        "last-modified": info.mtime.toUTCString(),
        "cache-control": pathname === "/" || file.endsWith(`${sep}index.html`) ? "no-cache" : cacheControl(pathname),
        "service-worker-allowed": "/",
      });
      if (req.method === "HEAD") {
        res.end();
        return;
      }

      const stream = range ? createReadStream(file, { start, end }) : createReadStream(file);
      stats.openReads += 1;
      let settled = false;
      const settle = () => {
        if (settled) return;
        settled = true;
        stats.openReads -= 1;
      };
      stream.once("close", settle);
      stream.once("error", () => {
        settle();
        res.destroy();
      });
      // A closed tab or a cancelled download leaves a paused stream and its
      // descriptor behind unless the response's close destroys it.
      res.once("close", () => {
        if (!res.writableFinished) stream.destroy();
        settle();
      });
      stream.pipe(res);
    } catch (error) {
      if (!res.headersSent) send(res, 500, noStore);
      else res.destroy();
      console.error("glass: request failed", error);
    }
  });

  server.maxConnections = maxConnections;
  // Only GET and HEAD are served: no legitimate request needs long to arrive,
  // and a slow reader should not pin a header buffer for Node's 60 s / 300 s
  // defaults. Keep-alive is short so idle connections release their descriptors.
  server.headersTimeout = 10_000;
  server.requestTimeout = 15_000;
  server.keepAliveTimeout = 5_000;

  // One timer for every relay socket instead of one per socket (wisp-js runs
  // its own 30 s ping interval already). Started on demand and unref'd so an
  // idle server can still exit.
  let sweeper = null;
  const stopSweeper = () => {
    if (sweeper && wispSockets.size === 0) {
      clearInterval(sweeper);
      sweeper = null;
    }
  };
  const sweep = () => {
    for (const open of wispSockets) {
      if (open.destroyed || open.writableLength > socketBufferBytes) open.destroy();
    }
    stopSweeper();
  };

  server.on("upgrade", (req, socket, head) => {
    if (!req.url || !req.url.split("?")[0].startsWith("/wisp/")) {
      socket.destroy();
      return;
    }
    if (!originAllowed(req, { allowNoOrigin, allowAnyOrigin, extra: extraOrigins })) {
      rejectUpgrade(socket, 403);
      return;
    }
    // wisp-js's stream cap is per WebSocket, so the process bound is sockets ×
    // streams. Refuse the extra sockets rather than let them multiply it.
    if (wispSockets.size >= wispConnections) {
      rejectUpgrade(socket, 503);
      return;
    }

    wispSockets.add(socket);
    socket.setNoDelay(true);
    // Notice a peer that vanished (laptop slept, network dropped) instead of
    // holding its streams until the OS TCP timeout.
    socket.setKeepAlive(true, 30_000);

    // wisp-js mutates `bufferedAmount` and only throttles at 32 MiB, checking
    // on a 10 ms timer, so a fast download into a slow client can queue far
    // past the budget before it notices. Enforce it on the write that crosses
    // it; the sweep below is a backstop for writes that bypass this method.
    const write = socket.write;
    socket.write = function guardedWrite(chunk, encoding, callback) {
      const ok = write.call(this, chunk, encoding, callback);
      if (this.writableLength > socketBufferBytes) this.destroy();
      return ok;
    };

    if (!sweeper) {
      sweeper = setInterval(sweep, 1000);
      sweeper.unref();
    }

    const done = () => {
      wispSockets.delete(socket);
      stopSweeper();
    };
    socket.once("close", done);
    socket.once("error", done);

    try {
      relay.routeRequest(req, socket, head);
    } catch (error) {
      console.error("glass: wisp upgrade failed", error);
      socket.destroy();
    }
  });

  server.on("close", () => {
    if (sweeper) clearInterval(sweeper);
    sweeper = null;
  });

  return { server, wispSockets, stats, root: rootDir };
}
