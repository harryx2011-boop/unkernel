import { createKernel, type KernelHandle } from "unkernel/web";
import kernelUrl from "unkernel/unkernel.wasm?url";
import { relayUrl } from "../net/relay";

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
  const kernel = new URL(import.meta.env.PROD ? `${kernelUrl}.gz` : kernelUrl, location.href).href;
  return createKernel({
    worker,
    kernel,
    compileInWorker: worker,
    // Alpine starts in 48 MiB; 256 leaves room for apk and CLI work without
    // reserving the 512 MiB-2 GiB the SDK picks from navigator.deviceMemory.
    memoryMiB: 256,
    distro: new URL(DISTRO_PATH, location.href).href,
    disks: [{ kind: "data", template: "bundled", mode: "persistent", backend: worker ? "opfs" : "idb", optional: true }],
    net: { kind: "net", backend: { kind: "wisp", servers: [relayUrl(wisp)] } },
  } as never);
}
