import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer as createTcpServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { WebSocket } from "ws";
import { client as wispClient } from "@mercuryworkshop/wisp-js/client";
import { createGlassServer } from "./app.mjs";

const listen = (server) =>
  new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server.address().port)));

function packet(type, id, payload = Buffer.alloc(0)) {
  const bytes = Buffer.alloc(5 + payload.length);
  bytes[0] = type;
  bytes.writeUInt32LE(id, 1);
  payload.copy(bytes, 5);
  return bytes;
}

function messages(socket) {
  const queue = [];
  const waiting = [];
  socket.on("message", (data) => {
    const bytes = Buffer.from(data);
    const next = waiting.shift();
    if (next) next(bytes);
    else queue.push(bytes);
  });
  return () =>
    new Promise((resolve, reject) => {
      if (queue.length) return resolve(queue.shift());
      const timer = setTimeout(() => reject(new Error("timed out waiting for a Wisp packet")), 5000);
      waiting.push((bytes) => {
        clearTimeout(timer);
        resolve(bytes);
      });
    });
}

test("Wisp relay carries a TCP stream and refuses a foreign Origin", { timeout: 20000 }, async (t) => {
  const echo = createTcpServer((socket) => socket.on("data", (data) => socket.write(data)));
  const echoPort = await listen(echo);
  const dir = await mkdtemp(join(tmpdir(), "glass-wisp-"));
  await writeFile(join(dir, "index.html"), "<!doctype html><title>glass test</title>");
  const { server } = createGlassServer({ root: dir, allowLoopback: true });
  const port = await listen(server);
  const origin = `http://127.0.0.1:${port}`;
  let socket;

  t.after(async () => {
    try {
      socket?.terminate();
    } catch {}
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    await new Promise((resolve) => echo.close(resolve));
    await rm(dir, { recursive: true, force: true });
  });

  socket = new WebSocket(`ws://127.0.0.1:${port}/wisp/`, { headers: { Origin: origin } });
  socket.on("error", () => {});
  // The server sends CONTINUE on stream 0 as soon as the upgrade completes, so
  // attach the reader before waiting for open or the first packet is lost.
  const next = messages(socket);
  await once(socket, "open");

  // A v1 client (no subprotocol) gets CONTINUE on stream 0 when setup finishes.
  const hello = await next();
  assert.equal(hello[0], 0x03);
  assert.equal(hello.readUInt32LE(1), 0);

  const id = 7;
  const host = Buffer.from("127.0.0.1");
  const connect = Buffer.alloc(8 + host.length);
  connect[0] = 0x01;
  connect.writeUInt32LE(id, 1);
  connect[5] = 0x01; // TCP
  connect.writeUInt16LE(echoPort, 6);
  host.copy(connect, 8);
  socket.send(connect);
  socket.send(packet(0x02, id, Buffer.from("ping")));

  let data;
  for (;;) {
    const message = await next();
    if (message[0] === 0x02) {
      data = message;
      break;
    }
    assert.ok(message[0] === 0x03, `unexpected Wisp packet type ${message[0]}`);
  }
  assert.equal(data.readUInt32LE(1), id);
  assert.equal(data.subarray(5).toString(), "ping");

  socket.send(packet(0x04, id, Buffer.from([0x02])));
  const closed = once(socket, "close");
  socket.close();
  await closed;

  const foreign = new WebSocket(`ws://127.0.0.1:${port}/wisp/`, {
    headers: { Origin: "http://evil.example" },
  });
  foreign.on("error", () => {});
  const [request, response] = await once(foreign, "unexpected-response");
  assert.equal(response.statusCode, 403);
  assert.equal(request.getHeaders().origin, "http://evil.example");
});

test("Wisp v2 client negotiates the subprotocol and streams", { timeout: 20000 }, async (t) => {
  const echo = createTcpServer((socket) => socket.on("data", (data) => socket.write(data)));
  const echoPort = await listen(echo);
  const dir = await mkdtemp(join(tmpdir(), "glass-wisp-v2-"));
  await writeFile(join(dir, "index.html"), "<!doctype html><title>glass v2 test</title>");
  const { server } = createGlassServer({ root: dir, allowLoopback: true, allowNoOrigin: true });
  const port = await listen(server);
  const connection = new wispClient.ClientConnection(`ws://127.0.0.1:${port}/wisp/`);

  t.after(async () => {
    try {
      connection.close();
    } catch {}
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    await new Promise((resolve) => echo.close(resolve));
    await rm(dir, { recursive: true, force: true });
  });

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("wisp v2 handshake timed out")), 5000);
    connection.onopen = () => {
      clearTimeout(timer);
      resolve();
    };
    connection.onerror = () => {
      clearTimeout(timer);
      reject(new Error("wisp v2 client error"));
    };
  });

  const echoed = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("wisp v2 stream timed out")), 5000);
    const stream = connection.create_stream("127.0.0.1", echoPort);
    stream.onmessage = (bytes) => {
      clearTimeout(timer);
      resolve(Buffer.from(bytes).toString());
    };
    stream.onclose = (reason) => {
      clearTimeout(timer);
      reject(new Error(`wisp v2 stream closed (${reason})`));
    };
    stream.send(new TextEncoder().encode("v2"));
  });
  assert.equal(echoed, "v2");
});

test("a stream larger than the relay's buffer window still echoes", { timeout: 20000 }, async (t) => {
  const echo = createTcpServer((socket) => socket.on("data", (data) => socket.write(data)));
  const echoPort = await listen(echo);
  const dir = await mkdtemp(join(tmpdir(), "glass-wisp-bulk-"));
  const { server } = createGlassServer({ root: dir, allowLoopback: true, allowNoOrigin: true });
  const port = await listen(server);
  const connection = new wispClient.ClientConnection(`ws://127.0.0.1:${port}/wisp/`);

  t.after(async () => {
    try {
      connection.close();
    } catch {}
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    await new Promise((resolve) => echo.close(resolve));
    await rm(dir, { recursive: true, force: true });
  });

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("wisp v2 handshake timed out")), 5000);
    connection.onopen = () => {
      clearTimeout(timer);
      resolve();
    };
    connection.onerror = () => {
      clearTimeout(timer);
      reject(new Error("wisp v2 client error"));
    };
  });

  // 64 chunks is twice the relay's upload window, so the stream has to keep
  // moving through CONTINUE frames instead of filling the queue and stalling.
  const chunk = new Uint8Array(16 * 1024).fill(0x62);
  const total = 64 * chunk.length;
  let received = 0;
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("bulk echo timed out")), 10000);
    const stream = connection.create_stream("127.0.0.1", echoPort);
    stream.onmessage = (bytes) => {
      received += bytes.byteLength ?? bytes.length;
      if (received >= total) {
        clearTimeout(timer);
        resolve();
      }
    };
    stream.onclose = () => {
      clearTimeout(timer);
      reject(new Error("bulk echo closed early"));
    };
    for (let i = 0; i < 64; i++) stream.send(chunk);
  });
  assert.equal(received, total);
});
