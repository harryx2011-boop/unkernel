import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StartPage } from "./StartPage";
import { getController, type ScramjetFrame } from "./scramjet";
import { normalizeTarget } from "./url";

export type BrowserPublicState = {
  url: string;
  /** The home page is up; the URL is empty and the proxy engine may not be
   *  loaded yet. The shell persists this, so closing the tab does not turn the
   *  home page back into the last site. */
  home: boolean;
  loading: boolean;
  canBack: boolean;
  canForward: boolean;
  error: string | null;
};

export type BrowserHandle = {
  go: (url: string) => void;
  back: () => void;
  forward: () => void;
  reload: () => void;
};

type Props = {
  /** The location to open: a URL, or the home page. The counter changes when
   *  the shell asks again (even for the same target). */
  initial: { url: string; home: boolean; nonce: number };
  /** The Wisp relay for this frame; empty means this origin's relay. */
  wisp: string;
  register: (handle: BrowserHandle | null) => void;
  onState: (state: BrowserPublicState) => void;
};

const EMPTY: BrowserPublicState = {
  url: "",
  home: true,
  loading: false,
  canBack: false,
  canForward: false,
  error: null,
};
const TIMEOUT_MS = 30_000;
const MAX_HISTORY = 50;

const describe = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** A typed `https://host` and the frame's `https://host/` are the same page.
 *  Storing one form keeps Back from landing on the page twice. */
const canonical = (url: string): string => {
  try {
    return new URL(url).href;
  } catch {
    return url;
  }
};

export function BrowserPage({ initial, wisp, register, onState }: Props): ReactElement {
  const [state, setState] = useState<BrowserPublicState>(() => ({
    ...EMPTY,
    home: initial.home || !initial.url,
  }));
  const [bootNonce, setBootNonce] = useState(0);
  /** The home page covers the frame until the first proxied document loads, so
   *  a slow bundle download never shows a blank white pane. */
  const [showStart, setShowStart] = useState(() => initial.home || !initial.url);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const frameRef = useRef<ScramjetFrame | null>(null);
  const stateRef = useRef<BrowserPublicState>(state);
  const homeRef = useRef(state.home);
  const pendingRef = useRef<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const historyRef = useRef<string[]>([]);
  const indexRef = useRef(-1);
  const onStateRef = useRef(onState);
  const registerRef = useRef(register);
  const initialRef = useRef(initial);
  const lastNonce = useRef(initial.nonce);

  useEffect(() => {
    onStateRef.current = onState;
  }, [onState]);

  useEffect(() => {
    registerRef.current = register;
  }, [register]);

  /** The iframe's load event and the shell both arrive here. */
  const commit = useCallback((patch: Partial<BrowserPublicState>) => {
    if (patch.home !== undefined) homeRef.current = patch.home;
    const next = { ...stateRef.current, ...patch };
    stateRef.current = next;
    setState(next);
    onStateRef.current(next);
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const armTimer = useCallback(() => {
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      if (!stateRef.current.loading) return;
      commit({ loading: false, error: "The page took too long to load. Check the address, or try another relay." });
    }, TIMEOUT_MS);
  }, [clearTimer, commit]);

  const remember = useCallback(
    (url: string) => {
      const history = historyRef.current;
      history.length = indexRef.current + 1;
      if (history[history.length - 1] !== url) history.push(url);
      if (history.length > MAX_HISTORY) history.shift();
      indexRef.current = history.length - 1;
      commit({ canBack: indexRef.current > 0, canForward: false });
    },
    [commit],
  );

  /** Read the target back out of the proxy URL (the frame stays same-origin,
   *  so this works without reaching into the proxied document). Returns false
   *  for about:blank and for anything that is not a proxied http(s) page. */
  const syncFromFrame = useCallback((): boolean => {
    const frame = frameRef.current;
    const iframe = iframeRef.current;
    if (!frame || !iframe) return false;

    let href = "";
    try {
      href = iframe.contentWindow?.location.href ?? "";
    } catch {
      return false;
    }
    if (!href || href === "about:blank") return false;

    let pathname = "";
    try {
      pathname = new URL(href).pathname;
    } catch {
      return false;
    }

    let prefix = frame.prefix;
    if (!prefix) return false;
    if (!prefix.startsWith("/")) {
      try {
        prefix = new URL(prefix, location.href).pathname;
      } catch {
        return false;
      }
    }
    if (!prefix.endsWith("/")) prefix += "/";
    if (!pathname.startsWith(prefix)) return false;

    const encoded = pathname.slice(prefix.length);
    if (!encoded) return false;

    let target = "";
    try {
      target = decodeURIComponent(encoded);
    } catch {
      return false;
    }
    if (!/^https?:\/\//i.test(target)) return false;

    const current = historyRef.current[indexRef.current] ?? "";
    if (current !== target) {
      if (canonical(current) === canonical(target)) historyRef.current[indexRef.current] = target;
      else remember(target);
    }
    pendingRef.current = target;
    commit({ url: target });
    return true;
  }, [commit, remember]);

  /** Show a URL without touching this page's history. Back/forward, retry and
   *  the first boot all go through here; the frame's own history is never
   *  trusted, because a relay change rebuilds it. */
  const open = useCallback(
    (target: string) => {
      pendingRef.current = target;
      commit({ url: target, home: false, loading: true, error: null });

      const frame = frameRef.current;
      if (!frame) {
        // The engine is not loaded yet (the home page needs none); the boot
        // effect picks this target up.
        setBootNonce((n) => n + 1);
        return;
      }
      try {
        frame.go(target);
      } catch (error) {
        clearTimer();
        commit({ loading: false, error: describe(error) });
        return;
      }
      armTimer();
    },
    [armTimer, clearTimer, commit],
  );

  const navigate = useCallback(
    (input: string) => {
      const target = canonical(normalizeTarget(input));
      if (!target) {
        pendingRef.current = null;
        clearTimer();
        // Home is a place in this history too: Back returns to the page you
        // were on, not the one before it.
        remember("");
        setShowStart(true);
        commit({ url: "", home: true, loading: false, error: null });
        return;
      }
      remember(target);
      open(target);
    },
    [clearTimer, commit, open, remember],
  );

  const handleLoad = useCallback(() => {
    if (!frameRef.current) return;
    // A navigation started before Home finished; the home page stays.
    if (homeRef.current) {
      clearTimer();
      commit({ loading: false, error: null });
      return;
    }
    const synced = syncFromFrame();
    if (!synced) {
      let href = "";
      try {
        href = iframeRef.current?.contentWindow?.location.href ?? "";
      } catch {
        href = "";
      }
      if (!href || href === "about:blank") return;
    }
    clearTimer();
    setShowStart(false);
    commit({ loading: false, error: null, home: false });
  }, [clearTimer, commit, syncFromFrame]);

  /** Back and forward differ only in the step; the page itself is opened by
   *  URL so it does not depend on the frame's history. */
  const step = useCallback(
    (delta: -1 | 1) => {
      const next = indexRef.current + delta;
      if (next < 0 || next >= historyRef.current.length) return;
      indexRef.current = next;
      const target = historyRef.current[next];
      const canBack = next > 0;
      const canForward = next < historyRef.current.length - 1;
      if (!target) {
        clearTimer();
        setShowStart(true);
        commit({ url: "", home: true, loading: false, error: null, canBack, canForward });
        return;
      }
      open(target);
      commit({ canBack, canForward });
    },
    [clearTimer, commit, open],
  );

  const back = useCallback(() => step(-1), [step]);
  const forward = useCallback(() => step(1), [step]);

  /** Retry reuses the frame when it exists: a second `createFrame` on the same
   *  iframe would stay in the controller's frame list for good. */
  const retry = useCallback(() => {
    const url = stateRef.current.url;
    const frame = frameRef.current;
    if (frame) {
      if (url) open(url);
      else {
        commit({ loading: true, error: null });
        frame.reload();
        armTimer();
      }
      return;
    }
    pendingRef.current = url || pendingRef.current;
    clearTimer();
    commit({ loading: true, error: null });
    setBootNonce((n) => n + 1);
  }, [armTimer, clearTimer, commit, open]);

  const reload = useCallback(() => {
    if (homeRef.current) return;
    const frame = frameRef.current;
    if (!frame) {
      retry();
      return;
    }
    commit({ loading: true, error: null });
    armTimer();
    try {
      frame.reload();
    } catch (error) {
      clearTimer();
      commit({ loading: false, error: describe(error) });
    }
  }, [armTimer, clearTimer, commit, retry]);

  const handle = useMemo<BrowserHandle>(
    () => ({ go: (url) => navigate(url), back, forward, reload }),
    [navigate, back, forward, reload],
  );

  useEffect(() => {
    registerRef.current(handle);
    return () => registerRef.current(null);
  }, [handle]);

  // The first boot uses the location present at mount; later shell requests
  // arrive through the nonce effect below.
  useEffect(() => {
    initialRef.current = initial;
  }, [initial]);

  useEffect(() => {
    let cancelled = false;
    let frame: ScramjetFrame | null = null;
    let controller: Awaited<ReturnType<typeof getController>> | null = null;
    const iframe = iframeRef.current;
    if (!iframe) return;

    // The home page needs no proxy engine. Starting it here would download the
    // Scramjet and libcurl bundles (and hold a controller) before the user has
    // asked for a single page.
    if (homeRef.current && !pendingRef.current) {
      clearTimer();
      setShowStart(true);
      commit({ url: "", home: true, loading: false, error: null });
      return;
    }

    const boot = async () => {
      commit({ loading: true, error: null });
      try {
        controller = await getController(wisp);
        if (cancelled) return;
        frame = controller.createFrame(iframe);
        frameRef.current = frame;
        iframe.addEventListener("load", handleLoad);

        // Home can be pressed while the bundles load.
        if (homeRef.current && !pendingRef.current) {
          clearTimer();
          setShowStart(true);
          commit({ url: "", home: true, loading: false, error: null });
          return;
        }

        const target = pendingRef.current ?? initialRef.current.url;
        pendingRef.current = null;
        if (target) open(target);
        else {
          clearTimer();
          commit({ loading: false, home: false });
        }
      } catch (error) {
        if (cancelled) return;
        clearTimer();
        commit({ loading: false, error: describe(error) });
      }
    };

    void boot();

    return () => {
      cancelled = true;
      iframe.removeEventListener("load", handleLoad);
      clearTimer();
      // A retry or a relay change should resume the page that was on screen.
      pendingRef.current = homeRef.current ? null : stateRef.current.url || pendingRef.current;
      if (frameRef.current === frame) frameRef.current = null;
      if (frame) {
        const list = controller?.frames;
        const at = list ? list.indexOf(frame) : -1;
        if (list && at >= 0) list.splice(at, 1);
        try {
          frame.element.src = "about:blank";
        } catch {
          // The frame is already gone.
        }
      }
    };
  }, [bootNonce, wisp, clearTimer, commit, handleLoad, open]);

  useEffect(() => {
    if (initial.nonce === lastNonce.current) return;
    lastNonce.current = initial.nonce;
    navigate(initial.url);
  }, [initial.nonce, initial.url, navigate]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-ground">
      <div className="relative min-h-0 flex-1 overflow-hidden bg-white">
        <iframe
          ref={iframeRef}
          title="Proxied page"
          className="h-full w-full border-0 bg-white"
          allow="clipboard-read; clipboard-write; fullscreen"
          referrerPolicy="no-referrer"
        />
        {showStart && !state.error && <StartPage onGo={navigate} wisp={wisp} />}
        {state.error && <ErrorState message={state.error} onRetry={retry} />}
      </div>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="absolute inset-0 z-10 grid place-items-center overflow-y-auto bg-ground p-6">
      <div className="card w-[min(430px,100%)] p-5">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 text-danger">
            <TriangleAlert className="size-4" strokeWidth={1.7} aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-[14px] font-semibold">This page did not load</h2>
            <p role="alert" className="mt-1 text-[12.5px] leading-relaxed break-words text-ink-muted">
              {message}
            </p>
            <Button variant="secondary" className="press mt-4 h-8" onClick={onRetry}>
              Try again
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
