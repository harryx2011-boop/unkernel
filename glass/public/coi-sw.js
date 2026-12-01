// Adds COOP/COEP headers on static hosts that cannot set them (surge.sh), so the
// page is cross-origin isolated and unkernel can run in a worker on several CPUs.
// Same idea as coi-serviceworker (MIT, Guido Zuidhof).
if (typeof window === "undefined") {
  self.addEventListener("install", () => self.skipWaiting());
  self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
  self.addEventListener("fetch", (e) => {
    const r = e.request;
    if (r.cache === "only-if-cached" && r.mode !== "same-origin") return;
    if (new URL(r.url).origin !== self.location.origin) return;
    e.respondWith(
      fetch(r).then((res) => {
        if (res.status === 0) return res;
        const headers = new Headers(res.headers);
        headers.set("Cross-Origin-Opener-Policy", "same-origin");
        headers.set("Cross-Origin-Embedder-Policy", "require-corp");
        headers.set("Cross-Origin-Resource-Policy", "same-origin");
        return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
      }),
    );
  });
} else if (!window.crossOriginIsolated && window.isSecureContext && "serviceWorker" in navigator && !sessionStorage.getItem("coi-tried")) {
  navigator.serviceWorker.register(document.currentScript.src).then((reg) => {
    sessionStorage.setItem("coi-tried", "1");
    if (reg.active && !navigator.serviceWorker.controller) location.reload();
    else reg.addEventListener("updatefound", () => reg.installing?.addEventListener("statechange", (ev) => ev.target.state === "activated" && location.reload()));
  });
}
