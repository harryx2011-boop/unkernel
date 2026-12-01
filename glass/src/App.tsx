import { useCallback, useEffect, useMemo, useState } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LiquidFilter } from "./components/LiquidFilter";
import { PANELS, panelById } from "./panels/registry";
import type { PanelProps } from "./panels/types";
import { loadPrefs, savePrefs, type Prefs } from "./settings/prefs";
import { Dock } from "./shell/Dock";
import { Sheet } from "./shell/Sheet";
import { BootNotice } from "./shell/BootNotice";
import { TerminalView } from "./terminal/TerminalView";
import { useVm } from "./vm/useVm";

export function App() {
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs);
  const [active, setActive] = useState<string | null>(() => (loadPrefs().apiKey ? null : "settings"));
  const vm = useVm(prefs.wisp);

  const setPrefs = useCallback((p: Prefs) => {
    savePrefs(p);
    setPrefsState(p);
  }, []);

  const toggle = useCallback((id: string) => setActive((cur) => (cur === id ? null : id)), []);

  const typeIntoTerminal = useCallback(
    (text: string, run = false) => vm.write(run ? `${text}\n` : text),
    [vm.write],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const digit = /^Digit([1-9])$/.exec(e.code);
      const p = e.altKey && !e.ctrlKey && !e.metaKey && digit ? PANELS[Number(digit[1]) - 1] : null;
      if (p) toggle(p.id);
      else if (e.key === "Escape" && active) setActive(null);
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [active, toggle]);

  const panelProps: PanelProps = useMemo(
    () => ({ vm, prefs, setPrefs, open: setActive, typeIntoTerminal }),
    [vm, prefs, setPrefs, typeIntoTerminal],
  );

  return (
    <TooltipProvider delayDuration={400} skipDelayDuration={300}>
      <LiquidFilter />
      <main className="fixed inset-0">
        <TerminalView vm={vm} />
        <BootNotice status={vm.status} onReboot={vm.reboot} />
      </main>
      <Sheet panel={panelById(active)} onClose={() => setActive(null)} props={panelProps} />
      <Dock active={active} onPick={toggle} status={vm.status} />
    </TooltipProvider>
  );
}
