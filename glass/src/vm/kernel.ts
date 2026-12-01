import { createKernel, type KernelHandle } from "unkernel/web";

export type BootOptions = { wisp: string };

const DISTRO_PATH = "distros/alpine.erofs";

export function canUseWorker() {
  return typeof SharedArrayBuffer === "function" && globalThis.crossOriginIsolated === true && typeof Worker === "function";
}

export function bootVm({ wisp }: BootOptions): Promise<KernelHandle> {
  const worker = canUseWorker();
  return createKernel({
    worker,
    distro: new URL(DISTRO_PATH, location.href).href,
    disks: [{ kind: "data", template: "bundled", mode: "persistent", backend: worker ? "opfs" : "idb", optional: true }],
    net: wisp ? { kind: "net", backend: { kind: "wisp", servers: [wisp] } } : undefined,
  } as never);
}
