import { useEffect, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import type { Vm } from "../vm/useVm";

const THEME = {
  background: "#00000000",
  foreground: "#e6e9ef",
  cursor: "#8fd3e8",
  selectionBackground: "#8fd3e855",
  black: "#1b1f27",
  brightBlack: "#5c6370",
  blue: "#7aa7ff",
  cyan: "#8fd3e8",
  green: "#9ad58a",
  yellow: "#e8c77a",
  red: "#f08a7e",
  magenta: "#c8a2f0",
  white: "#d7dbe3",
};

export function TerminalView({ vm }: { vm: Vm }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = new Terminal({
      allowTransparency: true,
      cursorBlink: true,
      fontFamily: getComputedStyle(document.documentElement).getPropertyValue("--font-mono"),
      fontSize: 14,
      lineHeight: 1.25,
      theme: THEME,
      // 500 lines is a few screens of history; 5000 held tens of MiB in the
      // worst case on a long-running shell.
      scrollback: 500,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(host.current!);
    const refit = () => {
      fit.fit();
      vm.resize(term.cols, term.rows);
    };
    refit();
    term.focus();
    vm.setSink((b) => term.write(b));
    const input = term.onData((d) => vm.write(d));
    const ro = new ResizeObserver(refit);
    ro.observe(host.current!);
    return () => {
      ro.disconnect();
      input.dispose();
      vm.setSink(null);
      term.dispose();
    };
  }, [vm.setSink, vm.write, vm.resize]);

  return <div ref={host} className="absolute inset-0" aria-label="Linux terminal" />;
}
