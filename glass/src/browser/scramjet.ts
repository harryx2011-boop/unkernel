/** Loads Scramjet's IIFE bundles on demand and owns the one controller.
 *
 *  The npm entry points are stubs that read globals set by the bundles, so the
 *  browser never imports the engine into Vite's graph: the three scripts are
 *  fetched only on the first navigation, which keeps the
 *  terminal's bundle (and its memory) untouched until proxying is used. */

import { relayUrl } from "../net/relay";

export type ScramjetFrame = {
  id: string;
  prefix: string;
  element: HTMLIFrameElement;
  go: (url: string) => void;
  back: () => void;
  forward: () => void;
  reload: () => void;
};

export type ScramjetController = {
  prefix: string;
  /** Append-only; the frame list is also how `setTransport` reaches frames. */
  frames: ScramjetFrame[];
  wait: () => Promise<void>;
  createFrame: (element: HTMLIFrameElement) => ScramjetFrame;
  setTransport: (transport: unknown) => void;
};

type ControllerCtor = new (options: {
  serviceworker: ServiceWorker;
  transport: unknown;
  config: {
    prefix: string;
    scramjetPath: string;
    wasmPath: string;
    injectPath: string;
  };
}) => ScramjetController;

type LibcurlCtor = new (options: { wisp: string }) => unknown;

declare global {
  interface Window {
    $scramjet?: { versionInfo?: { version?: string } };
    $scramjetController?: { Controller: ControllerCtor };
    LibcurlTransport?: { LibcurlClient: LibcurlCtor };
  }
}

const BUNDLES = ["proxy/scramjet/scramjet.js", "proxy/controller/controller.api.js", "proxy/libcurl/index.js"] as const;

const assetUrl = (path: string) => new URL(path, document.baseURI).href;

let bundles: Promise<void> | null = null;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const found = Array.from(document.scripts).find((s) => s.src === src);
    if (found?.dataset.glassLoaded === "1") return resolve();
    if (found?.dataset.glassFailed === "1") found.remove();

    const element = found ?? document.createElement("script");
    const done = () => {
      element.removeEventListener("load", onLoad);
      element.removeEventListener("error", onError);
    };
    const onLoad = () => {
      done();
      element.dataset.glassLoaded = "1";
      resolve();
    };
    const onError = () => {
      done();
      element.dataset.glassFailed = "1";
      element.remove();
      reject(new Error(`Could not load ${src}.`));
    };
    element.addEventListener("load", onLoad);
    element.addEventListener("error", onError);
    if (!found) {
      element.src = src;
      element.async = false;
      document.head.appendChild(element);
    }
  });
}

export function loadScramjet(): Promise<void> {
  bundles ??= (async () => {
    for (const path of BUNDLES) await loadScript(assetUrl(path));
    if (!window.$scramjet) throw new Error("The proxy engine did not start.");
    if (!window.$scramjetController?.Controller) throw new Error("The proxy controller did not start.");
    if (!window.LibcurlTransport?.LibcurlClient) throw new Error("The proxy transport did not start.");
  })().catch((error) => {
    bundles = null;
    throw error;
  });
  return bundles;
}

async function activeWorker(): Promise<ServiceWorker> {
  if (!("serviceWorker" in navigator)) throw new Error("This browser has no service worker support.");
  const ready = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("The proxy service worker did not start. Reload the page and try again.")), 10_000),
    ),
  ]);
  const worker = navigator.serviceWorker.controller ?? ready.active;
  if (!worker) throw new Error("The proxy service worker is not active yet. Reload the page and try again.");
  return worker;
}

async function createController(url: string): Promise<ScramjetController> {
  await loadScramjet();
  const serviceworker = await activeWorker();
  const Controller = window.$scramjetController?.Controller;
  const LibcurlClient = window.LibcurlTransport?.LibcurlClient;
  if (!Controller || !LibcurlClient) throw new Error("The proxy engine did not start.");

  const controller = new Controller({
    serviceworker,
    transport: new LibcurlClient({ wisp: url }),
    config: {
      prefix: "/~/sj/",
      scramjetPath: assetUrl("proxy/scramjet/scramjet.js"),
      wasmPath: assetUrl("proxy/scramjet/scramjet.wasm"),
      injectPath: assetUrl("proxy/controller/controller.inject.js"),
    },
  });
  await controller.wait();
  return controller;
}

/** One controller for the life of the page. Controller 0.1.0 has no close():
 *  its constructor's service-worker listener cannot be removed, so making a
 *  second one would keep the first (and its transport) alive forever. */
let cache: { wisp: string; controller: Promise<ScramjetController> } | null = null;

export function getController(wisp: string): Promise<ScramjetController> {
  const url = relayUrl(wisp);
  if (!cache) {
    let controller: Promise<ScramjetController>;
    controller = createController(url).catch((error) => {
      if (cache?.controller === controller) cache = null;
      throw error;
    });
    cache = { wisp: url, controller };
    return controller;
  }
  if (cache.wisp === url) return cache.controller;

  // A new relay moves the existing controller (and its frames) to a new
  // transport instead of building a second engine.
  const previous = cache.wisp;
  cache.wisp = url;
  return cache.controller
    .then((controller) => {
      const LibcurlClient = window.LibcurlTransport?.LibcurlClient;
      if (!LibcurlClient) throw new Error("The proxy transport did not start.");
      controller.setTransport(new LibcurlClient({ wisp: url }));
      return controller;
    })
    .catch((error) => {
      // Keep the relay that worked in the cache so the next attempt retries.
      if (cache?.wisp === url) cache.wisp = previous;
      throw error;
    });
}
