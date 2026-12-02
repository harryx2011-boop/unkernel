import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LiquidFilter } from "./components/LiquidFilter";
import { PAGES, pageById, terminalPage } from "./pages/registry";
import type { PageProps } from "./pages/types";
import { loadPrefs, savePrefs, type Prefs } from "./settings/prefs";
import { BootNotice } from "./shell/BootNotice";
import { Sidebar } from "./shell/Sidebar";
import { TopBar, parseAddress } from "./shell/TopBar";
import { TerminalView } from "./terminal/TerminalView";
import { useVm } from "./vm/useVm";

type Tabs = { pinned: string; open: string[]; active: string; history: string[]; index: number };

const initial = (pinned: string): Tabs => ({ pinned, open: [pinned], active: pinned, history: [pinned], index: 0 });

function opened(tabs: Tabs, page: string): Tabs {
  return { ...tabs, active: page, open: tabs.open.includes(page) ? tabs.open : [...tabs.open, page] };
}

function tabsReducer(tabs: Tabs, action: { type: "visit"; page: string } | { type: "back" } | { type: "forward" } | { type: "close"; page: string }): Tabs {
  switch (action.type) {
    case "visit": {
      if (action.page === tabs.active) return opened(tabs, action.page);
      const history = [...tabs.history.slice(0, tabs.index + 1), action.page];
      return { ...opened(tabs, action.page), history, index: history.length - 1 };
    }
    case "back":
    case "forward": {
      const index = tabs.index + (action.type === "back" ? -1 : 1);
      if (index < 0 || index >= tabs.history.length) return tabs;
      return { ...opened(tabs, tabs.history[index]), index };
    }
    case "close": {
      if (action.page === tabs.pinned || !tabs.open.includes(action.page)) return tabs;
      const at = tabs.open.indexOf(action.page);
      const open = tabs.open.filter((id) => id !== action.page);
      return { ...tabs, open, active: tabs.active === action.page ? open[Math.max(0, at - 1)] : tabs.active };
    }
  }
}

const narrow = () => window.matchMedia("(max-width: 767px)").matches;

export function App() {
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs);
  const [tabs, dispatch] = useReducer(tabsReducer, terminalPage, initial);
  const [sidebar, setSidebar] = useState(() => !narrow());
  const address = useRef<HTMLInputElement>(null);
  const vm = useVm(prefs.wisp);

  const setPrefs = useCallback((p: Prefs) => {
    savePrefs(p);
    setPrefsState(p);
  }, []);

  const visit = useCallback((page: string) => {
    dispatch({ type: "visit", page });
    if (narrow()) setSidebar(false);
  }, []);

  const typeIntoTerminal = useCallback(
    (text: string, run = false) => {
      vm.write(run ? `${text}\n` : text);
      if (run) visit(terminalPage);
    },
    [vm.write, visit],
  );

  const go = useCallback(
    (input: string) => {
      const target = parseAddress(input);
      if (!target) return;
      if ("page" in target) visit(target.page);
      else window.open(target.url, "_blank", "noopener,noreferrer");
      address.current?.blur();
    },
    [visit],
  );

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setSidebar(!mq.matches);
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const digit = /^Digit([1-9])$/.exec(e.code);
      const page = e.altKey && !e.ctrlKey && !e.metaKey && digit ? PAGES[Number(digit[1]) - 1] : null;
      if (page) visit(page.id);
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "l") address.current?.focus();
      else if (e.key === "Escape" && narrow() && sidebar) {
        e.preventDefault();
        e.stopPropagation();
        setSidebar(false);
        return;
      } else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [sidebar, visit]);

  const pageProps: PageProps = useMemo(
    () => ({ vm, prefs, setPrefs, open: visit, typeIntoTerminal }),
    [vm, prefs, setPrefs, visit, typeIntoTerminal],
  );

  return (
    <TooltipProvider delayDuration={400} skipDelayDuration={300}>
      <LiquidFilter />
      <div className="aurora" aria-hidden />
      <div className="grain" aria-hidden />
      <div className="relative z-[2] flex h-full">
        {sidebar && narrow() && (
          <button
            aria-label="Close sidebar"
            className="fixed inset-0 z-30 bg-black/60 backdrop-blur-[2px]"
            onClick={() => setSidebar(false)}
          />
        )}
        {sidebar && (
          <Sidebar
            open={tabs.open}
            active={tabs.active}
            status={vm.status}
            onVisit={visit}
            onClose={(page) => dispatch({ type: "close", page })}
            onNewTab={() => address.current?.focus()}
            onCloseDrawer={() => setSidebar(false)}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar
            ref={address}
            active={tabs.active}
            canBack={tabs.index > 0}
            canForward={tabs.index < tabs.history.length - 1}
            onBack={() => dispatch({ type: "back" })}
            onForward={() => dispatch({ type: "forward" })}
            onToggleSidebar={() => setSidebar((v) => !v)}
            onGo={go}
          />
          <main className="relative min-h-0 flex-1">
            <section hidden={tabs.active !== terminalPage} className="terminal-pane absolute inset-0">
              <TerminalView vm={vm} />
              <BootNotice status={vm.status} onReboot={vm.reboot} />
            </section>
            {tabs.open
              .filter((id) => id !== terminalPage)
              .map((id) => {
                const page = pageById(id);
                const Component = page?.component;
                if (!page || !Component) return null;
                const claude = id === "claude";
                return (
                  <section key={id} hidden={tabs.active !== id} aria-label={page.label} className="absolute inset-0 flex flex-col">
                    {claude ? (
                      <Component {...pageProps} />
                    ) : (
                      <div className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col px-4 pt-6 pb-5">
                        <header className="flex items-center gap-2.5 px-1 pb-4">
                          <page.icon className="size-4 text-ink-muted" aria-hidden />
                          <h1 className="text-lg leading-tight font-semibold">{page.label}</h1>
                        </header>
                        <div className="glass-card rise flex min-h-0 flex-1 flex-col overflow-hidden">
                          <div className="min-h-0 flex-1 pt-4">
                            <Component {...pageProps} />
                          </div>
                        </div>
                      </div>
                    )}
                  </section>
                );
              })}
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
