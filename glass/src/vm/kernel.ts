import { createKernel, type KernelHandle } from "unkernel/web";

export type BootOptions = { wisp: string };

const DISTRO_PATH = "distros/alpine.erofs";

declare global {
  interface Window {
    __coiPending?: boolean;
  }
}

export function canUseWorker() {
  return typeof SharedArrayBuffer === "function" && globalThis.crossOriginIsolated === true && typeof Worker === "function";
}

export function waitForIsolation(): Promise<void> {
  if (!window.__coiPending) return Promise.resolve();
  return new Promise((resolve) => window.addEventListener("coi-failed", () => resolve(), { once: true }));
}

export async function bootVm({ wisp }: BootOptions): Promise<KernelHandle> {
  await waitForIsolation();
  const worker = canUseWorker();
  return createKernel({
    worker,
    distro: new URL(DISTRO_PATH, location.href).href,
    disks: [{ kind: "data", template: "bundled", mode: "persistent", backend: worker ? "opfs" : "idb", optional: true }],
    net: wisp ? { kind: "net", backend: { kind: "wisp", servers: [wisp] } } : undefined,
  } as never);
}
