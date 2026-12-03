import { Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { BrowserHandle, BrowserPublicState } from "./browser/BrowserPage";
import { PAGES, pageById, terminalPage } from "./pages/registry";
import type { PageProps } from "./pages/types";
import { loadPrefs, savePrefs, type Prefs } from "./settings/prefs";
import { parseAddress } from "./shell/address";
import { BootNotice } from "./shell/BootNotice";
import { Sidebar } from "./shell/Sidebar";
import { startTabs, tabsReducer } from "./shell/tabs";
import { TopBar } from "./shell/TopBar";
import { TerminalView } from "./terminal/TerminalView";
import { useVm } from "./vm/useVm";

const narrow = () => window.matchMedia("(max-width: 767px)").matches;

const EMPTY_BROWSER: BrowserPublicState = { url: "", home: true, loading: false, canBack: false, canForward: false, error: null };

export function App() {
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs);
  const [tabs, dispatch] = useReducer(tabsReducer, startTabs(terminalPage, "browser"));
  const [sidebar, setSidebar] = useState(() => !narrow());
  const [modal, setModal] = useState(false);
  const [browser, setBrowser] = useState<BrowserPublicState>(EMPTY_BROWSER);
  const [browserTarget, setBrowserTarget] = useState({ url: "", home: true, nonce: 0 });
  const address = useRef<HTMLInputElement>(null);
  const browserRef = useRef<BrowserHandle | null>(null);
  const vm = useVm(prefs.wisp);

  const setPrefs = useCallback((p: Prefs) => {
    const persisted = savePrefs(p);
    setPrefsState(p);
    return persisted;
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

  /** An external address becomes a Browser tab; a page name stays internal. */
  const go = useCallback(
    (input: string) => {
      const target = parseAddress(input);
      if (!target) return;
      if ("page" in target) visit(target.page);
      else {
        setBrowserTarget((t) => ({ url: target.url, home: false, nonce: t.nonce + 1 }));
        visit("browser");
      }
      address.current?.blur();
    },
    [visit],
  );

  /** The Browser's address bar: page names still switch pages, everything
   *  else goes through the proxy frame without remounting it. */
  const browserGo = useCallback(
    (input: string) => {
      const target = parseAddress(input);
      if (!target) return;
      if ("page" in target) visit(target.page);
      else if (browserRef.current) browserRef.current.go(target.url);
      else {
        setBrowserTarget((t) => ({ url: target.url, home: false, nonce: t.nonce + 1 }));
        visit("browser");
      }
      address.current?.blur();
    },
    [visit],
  );

  const registerBrowser = useCallback((handle: BrowserHandle | null) => {
    browserRef.current = handle;
  }, []);

  // Keep the location (home or the last URL) so closing and reopening the
  // Browser tab resumes it, and Home survives a tab switch.
  const onBrowserState = useCallback((state: BrowserPublicState) => {
    setBrowser(state);
    setBrowserTarget((t) =>
      t.url === state.url && t.home === state.home ? t : { ...t, url: state.url, home: state.home },
    );
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setSidebar(!mq.matches);
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modal) return;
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
  }, [modal, sidebar, visit]);

  const browserApi = useMemo(
    () => ({
      initial: browserTarget,
      wisp: prefs.wisp,
      register: registerBrowser,
      onState: onBrowserState,
    }),
    [browserTarget, registerBrowser, onBrowserState, prefs.wisp],
  );

  const pageProps: PageProps = useMemo(
    () => ({ vm, prefs, setPrefs, open: visit, typeIntoTerminal, setModal, browser: browserApi }),
    [vm, prefs, setPrefs, visit, typeIntoTerminal, browserApi],
  );

  const phone = narrow();

  return (
    <TooltipProvider delayDuration={400} skipDelayDuration={300}>
      <div className="light" aria-hidden />
      <div className="relative z-[2] flex h-full">
        {sidebar && phone && (
          <button aria-label="Close sidebar" className="scrim fixed inset-0 z-30" onClick={() => setSidebar(false)} />
        )}
        {sidebar && (
          <Sidebar
            overlay={phone}
            open={tabs.open}
            active={tabs.active}
            status={vm.status}
            onVisit={visit}
            onClose={(page) => dispatch({ type: "close", page })}
            onNewTab={() => {
              if (narrow()) setSidebar(false);
              requestAnimationFrame(() => address.current?.focus());
            }}
            onCloseDrawer={() => setSidebar(false)}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col" inert={sidebar && phone ? true : undefined}>
          <TopBar
            ref={address}
            active={tabs.active}
            canBack={tabs.index > 0}
            canForward={tabs.index < tabs.history.length - 1}
            onBack={() => dispatch({ type: "back" })}
            onForward={() => dispatch({ type: "forward" })}
            onToggleSidebar={() => setSidebar((v) => !v)}
            onGo={go}
            browser={
              tabs.active === "browser"
                ? {
                    url: browser.url,
                    loading: browser.loading,
                    canBack: browser.canBack,
                    canForward: browser.canForward,
                    onGo: browserGo,
                    onBack: () => browserRef.current?.back(),
                    onForward: () => browserRef.current?.forward(),
                    onReload: () => browserRef.current?.reload(),
                    onHome: () => browserRef.current?.go(""),
                  }
                : undefined
            }
            inert={modal}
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
                return (
                  <section key={id} hidden={tabs.active !== id} aria-label={page.label} className="absolute inset-0 flex flex-col">
                    {page.layout === "full" ? (
                      <Suspense fallback={<PageFallback label={page.label} />}>
                        <Component {...pageProps} />
                      </Suspense>
                    ) : (
                      <div className="page rise">
                        <header className="page-head">
                          <span className="page-mark">
                            <page.icon className="size-4" aria-hidden />
                          </span>
                          <div className="min-w-0">
                            <h1 className="page-title">{page.label}</h1>
                            {page.description && <p className="page-note">{page.description}</p>}
                          </div>
                        </header>
                        <div className="card page-body">
                          <Suspense fallback={<PageFallback label={page.label} />}>
                            <Component {...pageProps} />
                          </Suspense>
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

function PageFallback({ label }: { label: string }) {
  return (
    <div className="grid h-full place-items-center p-6">
      <span className="flex items-center gap-2 text-[12.5px] text-ink-muted">
        <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
        Loading {label}…
      </span>
    </div>
  );
}
