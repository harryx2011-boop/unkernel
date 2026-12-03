// The one root service worker. It adds COOP/COEP where the host cannot (so
// unkernel can run in a worker), caches hashed assets, and routes Scramjet's
// proxied pages. One worker owns the root scope: two would fight over it.
if (typeof window === "undefined") {
  // Scramjet's service-worker half. It defines $scramjetController, which
  // shouldRoute()/route() use. A missing file (an old deploy) must not break
  // isolation and the terminal, so the failure is contained.
  try {
    importScripts(new URL("proxy/controller/controller.sw.js", self.location.href).href);
  } catch (error) {
    console.warn("glass: proxy service worker is unavailable", error);
  }

  const ASSETS = "glass-assets-v2";
  const isolate = (res) => {
    if (res.status === 0) return res;
    const headers = new Headers(res.headers);
    headers.set("Cross-Origin-Opener-Policy", "same-origin");
    headers.set("Cross-Origin-Embedder-Policy", "require-corp");
    headers.set("Cross-Origin-Resource-Policy", "same-origin");
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  };
  const family = (path) => path.slice(path.lastIndexOf("/") + 1).replace(/-[\w-]{8}\.\w+$/, "");
  const cacheFirst = async (req) => {
    const cache = await caches.open(ASSETS);
    const hit = await cache.match(req);
    if (hit) return hit;
    const res = isolate(await fetch(req));
    if (res.ok) {
      const path = new URL(req.url).pathname;
      for (const old of await cache.keys()) {
        const oldPath = new URL(old.url).pathname;
        if (oldPath !== path && family(oldPath) === family(path)) await cache.delete(old);
      }
      await cache.put(req, res.clone());
    }
    return res;
  };
  const fetchUncompressed = async (req) => {
    const headers = new Headers(req.headers);
    headers.set("range", "bytes=0-");
    const res = await fetch(new Request(req, { headers }));
    const total = /\/(\d+)$/.exec(res.headers.get("content-range") ?? "")?.[1];
    if (res.status !== 206 || !total) return isolate(res);
    const out = new Headers(res.headers);
    out.delete("content-range");
    out.set("content-length", total);
    return isolate(new Response(res.body, { status: 200, statusText: "OK", headers: out }));
  };
  self.addEventListener("install", () => self.skipWaiting());
  self.addEventListener("activate", (event) =>
    event.waitUntil(
      (async () => {
        for (const key of await caches.keys()) {
          if (key.startsWith("glass-assets-") && key !== ASSETS) await caches.delete(key);
        }
        await self.clients.claim();
      })(),
    ),
  );
  self.addEventListener("fetch", (e) => {
    const r = e.request;
    if (r.cache === "only-if-cached" && r.mode !== "same-origin") return;
    const url = new URL(r.url);
    if (url.origin !== self.location.origin) return;

    // Scramjet's frames and their subresources first; everything else is the
    // app shell, the kernel, the distro or a relay asset.
    try {
      if (self.$scramjetController?.shouldRoute(e)) {
        e.respondWith(self.$scramjetController.route(e));
        return;
      }
    } catch (error) {
      console.warn("glass: proxy route failed", error);
    }

    const whole = r.method === "GET" && !r.headers.has("range");
    if (whole && url.pathname.includes("/assets/")) e.respondWith(cacheFirst(r));
    else if (whole && url.pathname.includes("/distros/")) e.respondWith(fetchUncompressed(r));
    else e.respondWith(fetch(r).then(isolate));
  });
} else if (window.isSecureContext && "serviceWorker" in navigator) {
  const isolated = window.crossOriginIsolated;
  const tries = Number(sessionStorage.getItem("coi-tries") || 0);
  // The reload loop to get isolation is bounded. Registration itself is not:
  // the proxy needs the worker even when isolation was given up on.
  const wantIsolation = !isolated && tries < 2;
  if (isolated) sessionStorage.removeItem("coi-tries");
  else if (wantIsolation) {
    window.__coiPending = true;
    sessionStorage.setItem("coi-tries", String(tries + 1));
  }

  const src = document.currentScript?.src ?? new URL("coi-sw.js", location.href).href;
  const failed = () => {
    window.__coiPending = false;
    window.dispatchEvent(new Event("coi-failed"));
  };

  navigator.serviceWorker.register(src, { scope: "./" }).then(
    (reg) => {
      if (!wantIsolation) return;
      const reload = () => location.reload();
      if (reg.active) return reload();
      reg.addEventListener("updatefound", () =>
        reg.installing?.addEventListener("statechange", (ev) => ev.target.state === "activated" && reload()),
      );
    },
    failed,
  );
}
