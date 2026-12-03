import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { WebSocket } from "ws";
import { createGlassServer } from "./app.mjs";

const listen = (server) =>
  new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server.address().port)));

async function stop(server) {
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
}

async function fixture(t, prefix) {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  await writeFile(join(dir, "index.html"), "<!doctype html><title>glass</title>");
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

async function until(check, timeoutMs = 3000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error("condition was not met before the timeout");
}

test("static files keep their length, isolation headers and HEAD body", async (t) => {
  const dir = await fixture(t, "glass-app-");
  const { server, stats } = createGlassServer({ root: dir });
  const port = await listen(server);
  t.after(() => stop(server));
  const origin = `http://127.0.0.1:${port}`;

  const body = "<!doctype html><title>glass</title>";
  const response = await fetch(`${origin}/index.html`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-length"), String(Buffer.byteLength(body)));
  assert.equal(response.headers.get("transfer-encoding"), null);
  assert.equal(response.headers.get("cross-origin-opener-policy"), "same-origin");
  assert.equal(response.headers.get("cross-origin-embedder-policy"), "require-corp");
  assert.equal(await response.text(), body);
  assert.equal(stats.openReads, 0);

  const head = await fetch(`${origin}/index.html`, { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get("content-length"), String(Buffer.byteLength(body)));
  assert.equal(await head.text(), "");

  const health = await (await fetch(`${origin}/healthz`)).json();
  assert.equal(health.ok, true);
  assert.equal(health.openReads, 0);
  assert.equal(health.wispConnectionLimit, 16);
});

test("byte ranges are served, because the distro image needs random access", async (t) => {
  const dir = await fixture(t, "glass-range-");
  const bytes = Buffer.from(Array.from({ length: 1000 }, (_, i) => i % 256));
  await writeFile(join(dir, "image.erofs"), bytes);
  const { server } = createGlassServer({ root: dir });
  const port = await listen(server);
  t.after(() => stop(server));
  const origin = `http://127.0.0.1:${port}`;

  const whole = await fetch(`${origin}/image.erofs`);
  assert.equal(whole.status, 200);
  assert.equal(whole.headers.get("accept-ranges"), "bytes");

  const middle = await fetch(`${origin}/image.erofs`, { headers: { range: "bytes=10-19" } });
  assert.equal(middle.status, 206);
  assert.equal(middle.headers.get("content-range"), "bytes 10-19/1000");
  assert.equal(middle.headers.get("content-length"), "10");
  assert.deepEqual(Buffer.from(await middle.arrayBuffer()), bytes.subarray(10, 20));

  const tail = await fetch(`${origin}/image.erofs`, { headers: { range: "bytes=-5" } });
  assert.equal(tail.status, 206);
  assert.equal(tail.headers.get("content-range"), "bytes 995-999/1000");
  assert.deepEqual(Buffer.from(await tail.arrayBuffer()), bytes.subarray(995));

  const open = await fetch(`${origin}/image.erofs`, { headers: { range: "bytes=990-" } });
  assert.equal(open.status, 206);
  assert.equal(open.headers.get("content-length"), "10");

  // Clamped to the file, the way a client that asks past the end is answered.
  const clamped = await fetch(`${origin}/image.erofs`, { headers: { range: "bytes=995-1200" } });
  assert.equal(clamped.status, 206);
  assert.equal(clamped.headers.get("content-range"), "bytes 995-999/1000");

  const past = await fetch(`${origin}/image.erofs`, { headers: { range: "bytes=2000-" } });
  assert.equal(past.status, 416);
  assert.equal(past.headers.get("content-range"), "bytes */1000");

  // A form the server does not implement falls back to the whole file.
  const multi = await fetch(`${origin}/image.erofs`, { headers: { range: "bytes=0-1,4-5" } });
  assert.equal(multi.status, 200);
});

test("an aborted download releases its read stream", async (t) => {
  const dir = await fixture(t, "glass-abort-");
  // Large enough that the server cannot finish it inside the client's socket
  // buffers before the abort.
  await writeFile(join(dir, "big.bin"), Buffer.alloc(16 * 1024 * 1024, 0x61));
  const { server, stats } = createGlassServer({ root: dir });
  const port = await listen(server);
  t.after(() => stop(server));

  const socket = connect(port, "127.0.0.1");
  socket.on("error", () => {});
  await once(socket, "connect");
  socket.write("GET /big.bin HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n");
  await once(socket, "data");
  assert.equal(stats.openReads, 1, "the response should still be streaming");

  socket.destroy();
  await until(() => stats.openReads === 0);
});

test("allowAnyOrigin accepts a foreign Origin for tunnelled hosting", async (t) => {
  const dir = await fixture(t, "glass-origin-");
  const { server } = createGlassServer({ root: dir, allowAnyOrigin: true });
  const port = await listen(server);
  t.after(() => stop(server));

  const socket = new WebSocket(`ws://127.0.0.1:${port}/wisp/`, {
    headers: { Origin: "https://glass.example" },
  });
  socket.on("error", () => {});
  t.after(() => socket.terminate());
  await once(socket, "open");
  assert.equal(socket.readyState, WebSocket.OPEN);
  socket.close();
});

test("the relay refuses sockets past its connection cap", async (t) => {
  const dir = await fixture(t, "glass-cap-");
  const { server, wispSockets } = createGlassServer({ root: dir, allowNoOrigin: true, wispConnections: 1 });
  const port = await listen(server);
  t.after(() => stop(server));

  const first = new WebSocket(`ws://127.0.0.1:${port}/wisp/`);
  first.on("error", () => {});
  t.after(() => first.terminate());
  await once(first, "open");
  assert.equal(wispSockets.size, 1);

  const second = new WebSocket(`ws://127.0.0.1:${port}/wisp/`);
  second.on("error", () => {});
  const [, response] = await once(second, "unexpected-response");
  assert.equal(response.statusCode, 503);
  assert.equal(wispSockets.size, 1);

  const closed = once(first, "close");
  first.close();
  await closed;
  await until(() => wispSockets.size === 0);
});
