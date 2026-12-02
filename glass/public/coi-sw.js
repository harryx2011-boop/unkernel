// Adds COOP/COEP headers on static hosts that cannot set them (surge.sh), so the
// page is cross-origin isolated and unkernel can run in a worker on several CPUs.
// Same idea as coi-serviceworker (MIT, Guido Zuidhof).
if (typeof window === "undefined") {
  const ASSETS = "glass-assets-v1";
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
  self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
  self.addEventListener("fetch", (e) => {
    const r = e.request;
    if (r.cache === "only-if-cached" && r.mode !== "same-origin") return;
    const url = new URL(r.url);
    if (url.origin !== self.location.origin) return;
    const whole = r.method === "GET" && !r.headers.has("range");
    if (whole && url.pathname.includes("/assets/")) e.respondWith(cacheFirst(r));
    else if (whole && url.pathname.includes("/distros/")) e.respondWith(fetchUncompressed(r));
    else e.respondWith(fetch(r).then(isolate));
  });
} else if (window.crossOriginIsolated) {
  sessionStorage.removeItem("coi-tries");
} else if (window.isSecureContext && "serviceWorker" in navigator) {
  const tries = Number(sessionStorage.getItem("coi-tries") || 0);
  if (tries < 2) {
    window.__coiPending = true;
    sessionStorage.setItem("coi-tries", String(tries + 1));
    const giveUp = () => {
      window.__coiPending = false;
      window.dispatchEvent(new Event("coi-failed"));
    };
    navigator.serviceWorker.register(document.currentScript.src).then((reg) => {
      if (reg.active) return location.reload();
      reg.addEventListener("updatefound", () =>
        reg.installing?.addEventListener("statechange", (ev) => ev.target.state === "activated" && location.reload()),
      );
    }, giveUp);
  }
}
