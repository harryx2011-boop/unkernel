import { useCallback, useEffect, useRef, useState } from "react";
import type { KernelHandle } from "unkernel/web";
import { bootVm } from "./kernel";
import { appendTail, BOOT_LOG_TIMEOUT_MS, createBootGate } from "./tail";

export type VmStatus = { kind: "booting" } | { kind: "running" } | { kind: "stopped"; reason: string } | { kind: "failed"; message: string };

type Sink = (text: string) => void;

let previous: Promise<unknown> = Promise.resolve();

async function stopAndWait(vm: KernelHandle | null) {
  if (!vm) return;
  vm.stop?.();
  await Promise.race([vm.exited, new Promise((r) => setTimeout(r, 5000))]).catch(() => {});
}

export function useVm(wisp: string) {
  const [status, setStatus] = useState<VmStatus>({ kind: "booting" });
  const [bootId, setBootId] = useState(0);
  const vmRef = useRef<KernelHandle | null>(null);
  const sinkRef = useRef<Sink | null>(null);
  const tailRef = useRef("");

  useEffect(() => {
    let cancelled = false;
    let vm: KernelHandle | null = null;
    const decoder = new TextDecoder();
    const gate = createBootGate((s) => sinkRef.current?.(s));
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
      setStatus({ kind: "running" });
      vm.output
        .pipeTo(
          new WritableStream({
            write: (b: Uint8Array) => {
              const text = decoder.decode(b, { stream: true });
              gate.feed(text);
              tailRef.current = appendTail(tailRef.current, text);
            },
          }),
        )
        .catch(() => {});
      vm.exited.then((r: { reason?: string; kind?: string }) => {
        gate.flush();
        if (!cancelled) setStatus({ kind: "stopped", reason: r.reason ?? r.kind ?? "exited" });
      });
    });
    previous = boot;

    return () => {
      cancelled = true;
      clearTimeout(gateTimer);
      vmRef.current = null;
      previous = boot.then(() => stopAndWait(vm));
    };
  }, [wisp, bootId]);

  const write = useCallback((data: string) => vmRef.current?.write(data), []);
  const resize = useCallback((cols: number, rows: number) => vmRef.current?.resize(cols, rows), []);
  const setSink = useCallback((sink: Sink | null) => (sinkRef.current = sink), []);
  const tail = useCallback(() => tailRef.current, []);
  const reboot = useCallback(() => setBootId((n) => n + 1), []);

  return { status, write, resize, setSink, tail, reboot };
}

export type Vm = ReturnType<typeof useVm>;
