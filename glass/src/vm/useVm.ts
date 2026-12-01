import { useCallback, useEffect, useRef, useState } from "react";
import type { KernelHandle } from "unkernel/web";
import { bootVm } from "./kernel";
import { appendTail, BOOT_LOG_TIMEOUT_MS, createBootGate } from "./tail";

export type VmStatus = { kind: "booting" } | { kind: "running" } | { kind: "stopped"; reason: string } | { kind: "failed"; message: string };

type Sink = (text: string) => void;

const SYNC_TIMEOUT_MS = 3000;
const EXIT_TIMEOUT_MS = 5000;

let previous: Promise<unknown> = Promise.resolve();

const syncVm = (vm: KernelHandle) => Promise.resolve(vm.sync({ timeout: SYNC_TIMEOUT_MS } as never)).catch(() => {});

async function stopAndWait(vm: KernelHandle | null) {
  if (!vm) return;
  await syncVm(vm);
  vm.stop?.();
  await Promise.race([vm.exited, new Promise((r) => setTimeout(r, EXIT_TIMEOUT_MS))]).catch(() => {});
}

export function useVm(wisp: string) {
  const [status, setStatus] = useState<VmStatus>({ kind: "booting" });
  const [bootId, setBootId] = useState(0);
  const vmRef = useRef<KernelHandle | null>(null);
  const sinkRef = useRef<Sink | null>(null);
  const tailRef = useRef("");
  const sizeRef = useRef<[number, number] | null>(null);

  useEffect(() => {
    let cancelled = false;
    let vm: KernelHandle | null = null;
    const decoder = new TextDecoder();
    const gate = createBootGate((s) => !cancelled && sinkRef.current?.(s));
    const gateTimer = setTimeout(gate.flush, BOOT_LOG_TIMEOUT_MS);
    setStatus({ kind: "booting" });
    tailRef.current = "";

    const boot = previous.then(async () => {
      if (cancelled) return;
      try {
        vm = await bootVm({ wisp });
      } catch (e) {
        if (!cancelled) setStatus({ kind: "failed", message: e instanceof Error ? e.message : String(e) });
        return;
      }
      if (cancelled) return stopAndWait(vm);
      vmRef.current = vm;
      if (sizeRef.current) vm.resize(...sizeRef.current);
      setStatus({ kind: "running" });
      vm.output
        .pipeTo(
          new WritableStream({
            write: (b: Uint8Array) => {
              if (cancelled) return;
              const text = decoder.decode(b, { stream: true });
              gate.feed(text);
              tailRef.current = appendTail(tailRef.current, text);
            },
          }),
        )
        .catch(() => {});
      vm.exited.then((r: { reason?: string; kind?: string }) => {
        if (cancelled) return;
        gate.flush();
        setStatus({ kind: "stopped", reason: r.reason ?? r.kind ?? "exited" });
      });
    });
    previous = boot.catch(() => {});

    const onHide = () => vm && void syncVm(vm);
    window.addEventListener("pagehide", onHide);

    return () => {
      cancelled = true;
      clearTimeout(gateTimer);
      window.removeEventListener("pagehide", onHide);
      vmRef.current = null;
      previous = previous.then(() => stopAndWait(vm)).catch(() => {});
    };
  }, [wisp, bootId]);

  const write = useCallback((data: string) => vmRef.current?.write(data), []);
  const resize = useCallback((cols: number, rows: number) => {
    sizeRef.current = [cols, rows];
    vmRef.current?.resize(cols, rows);
  }, []);
  const setSink = useCallback((sink: Sink | null) => {
    sinkRef.current = sink;
  }, []);
  const tail = useCallback(() => tailRef.current, []);
  const reboot = useCallback(() => setBootId((n) => n + 1), []);

  return { status, write, resize, setSink, tail, reboot };
}

export type Vm = ReturnType<typeof useVm>;
