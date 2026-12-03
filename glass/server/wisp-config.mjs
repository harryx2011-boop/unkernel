import { logging, server as wisp } from "@mercuryworkshop/wisp-js/server";

/**
 * The relay is deliberately small. Every number here bounds memory, because
 * each proxied stream owns two queues and a TCP socket:
 *
 * - `streamsPerConnection` goes into wisp-js's `stream_limit_total`, which it
 *   checks against the connection's own `streams` object, not the process.
 *   64 is what one proxied page needs: libcurl keeps one TCP connection per
 *   origin and a busy page can hold a few dozen open.
 * - `wispConnections` is the other half of that product. wisp-js's limit is
 *   per WebSocket, so without a socket cap the real bound would be 64 × every
 *   visitor. Extra upgrades are refused with 503.
 * - `streamBufferChunks` is wisp-js's per-stream upload queue. Its default of
 *   128 chunks is up to 8 MiB per stream at Node's 64 KiB reads; 32 gives the
 *   same flow control (the client honours CONTINUE) at a quarter of the memory.
 * - `socketBufferBytes` is the write-queue budget app.mjs enforces on the TCP
 *   socket. wisp-js itself only throttles once a WebSocket has 32 MiB queued.
 */
export const WISP_LIMITS = Object.freeze({
  streamsPerConnection: 64,
  wispConnections: 16,
  streamBufferChunks: 32,
  socketBufferBytes: 4 * 1024 * 1024,
});

const LOG_LEVELS = Object.freeze({
  debug: logging.DEBUG,
  info: logging.INFO,
  warn: logging.WARN,
  error: logging.ERROR,
  silent: logging.NONE,
});

export function configureWisp({ allowLoopback = false, logLevel = "warn" } = {}) {
  wisp.options.stream_limit_total = WISP_LIMITS.streamsPerConnection;
  // wisp-js 0.4.1's per-host check does `for (const s of connection.streams)`
  // on a plain object, which throws for any value but -1 (no limit). The total
  // cap below still bounds sockets, so leave this off rather than crash CONNECT.
  wisp.options.stream_limit_per_host = -1;
  wisp.options.allow_udp_streams = false;
  wisp.options.allow_private_ips = false;
  wisp.options.allow_loopback_ips = allowLoopback;
  wisp.options.dns_ttl = 120;
  wisp.options.wisp_version = 2;
  wisp.options.wisp_motd = null;
  // Read once per stream, when its upload queue is built: set it before any
  // connection is accepted.
  wisp.ServerStream.buffer_size = WISP_LIMITS.streamBufferChunks;
  // Per-connection INFO lines are hundreds of strings per proxied page. Warn
  // is the useful default for a served relay; dev passes "info".
  logging.set_level(LOG_LEVELS[logLevel] ?? logging.WARN);
  return wisp;
}

/**
 * A browser always sends Origin on a WebSocket. Accept it only when it is the
 * host the page was served from (or an explicitly configured origin). This
 * keeps other sites from using the relay through a visitor's browser. A
 * non-browser client (the SDK in Node, tests) can opt out with
 * GLASS_WISP_ALLOW_NO_ORIGIN=1. A reverse proxy that forwards the browser's
 * public Origin while Host stays loopback cannot be compared, so that setup
 * opts out with GLASS_WISP_ALLOW_ANY=1.
 */
export function originAllowed(req, { allowNoOrigin = false, allowAnyOrigin = false, extra = [] } = {}) {
  const origin = req.headers.origin;
  if (!origin) return allowNoOrigin;
  if (allowAnyOrigin) return true;
  if (extra.includes(origin)) return true;
  let host;
  try {
    host = new URL(origin).host;
  } catch {
    return false;
  }
  const expected = req.headers["x-forwarded-host"] ?? req.headers.host;
  return Boolean(host && expected && host === expected);
}
